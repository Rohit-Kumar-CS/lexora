"""File storage for uploads (case documents, Lawyer IDs, profile photos).

Two backends, chosen by environment variables:

  * S3-compatible bucket  - set S3_BUCKET (+ S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_ENDPOINT_URL for
    Cloudflare R2 / Supabase / Backblaze). Files survive redeploys and restarts. Recommended for a live site.
  * Local folder          - default. Folder = UPLOAD_DIR (or ./uploads). On Render this is only permanent
    if UPLOAD_DIR points to a Persistent Disk (paid), e.g. UPLOAD_DIR=/var/data/uploads.

Files are never public. Every download goes through the app, which checks who is asking first.
"""
import io, os, shutil, logging

from flask import send_file, send_from_directory, abort

log = logging.getLogger("lexora.storage")
AREAS = ("docs", "ids", "avatars")


class LocalStorage:
    kind = "local"

    def __init__(self, root):
        self.root = os.path.abspath(root)
        os.makedirs(self.root, exist_ok=True)

    def describe(self):
        return f"local folder {self.root}"

    def _dir(self, area):
        assert area in AREAS
        d = self.root if area == "docs" else os.path.join(self.root, area)   # docs stay in the root (old layout)
        os.makedirs(d, exist_ok=True)
        return d

    def put(self, area, name, fileobj):
        fileobj.seek(0)
        with open(os.path.join(self._dir(area), os.path.basename(name)), "wb") as out:
            shutil.copyfileobj(fileobj, out)

    def send(self, area, name, **kw):
        return send_from_directory(self._dir(area), os.path.basename(name), **kw)

    def delete(self, area, name):
        try:
            os.remove(os.path.join(self._dir(area), os.path.basename(name)))
        except OSError:
            pass

    def check(self):
        probe = os.path.join(self._dir("docs"), ".write-test")
        with open(probe, "w") as f: f.write("ok")
        os.remove(probe)


class S3Storage:
    kind = "s3"

    def __init__(self):
        import boto3
        from botocore.config import Config
        self.bucket = os.environ["S3_BUCKET"].strip()
        self.endpoint = (os.environ.get("S3_ENDPOINT_URL") or "").strip() or None
        self.client = boto3.client(
            "s3", endpoint_url=self.endpoint,
            region_name=(os.environ.get("S3_REGION") or "auto").strip(),
            aws_access_key_id=os.environ["S3_ACCESS_KEY_ID"].strip(),
            aws_secret_access_key=os.environ["S3_SECRET_ACCESS_KEY"].strip(),
            config=Config(signature_version="s3v4", s3={"addressing_style": "path"},
                          retries={"max_attempts": 3}, connect_timeout=10, read_timeout=30))

    def describe(self):
        return f"S3 bucket '{self.bucket}'" + (f" at {self.endpoint}" if self.endpoint else "")

    @staticmethod
    def _key(area, name):
        assert area in AREAS
        return f"{area}/{os.path.basename(name)}"

    def put(self, area, name, fileobj):
        fileobj.seek(0)
        self.client.upload_fileobj(fileobj, self.bucket, self._key(area, name))

    def send(self, area, name, mimetype=None, as_attachment=False, download_name=None, **_):
        from botocore.exceptions import ClientError
        try:
            obj = self.client.get_object(Bucket=self.bucket, Key=self._key(area, name))
        except ClientError as e:
            if e.response.get("Error", {}).get("Code") in ("NoSuchKey", "404", "NotFound"): abort(404)
            raise
        data = io.BytesIO(obj["Body"].read())                    # files are limited to 20 MB, so this is fine
        return send_file(data, mimetype=mimetype or "application/octet-stream",
                         as_attachment=as_attachment, download_name=download_name or name)

    def delete(self, area, name):
        try:
            self.client.delete_object(Bucket=self.bucket, Key=self._key(area, name))
        except Exception:
            log.warning("Could not delete %s/%s from the bucket", area, name, exc_info=True)

    def check(self):
        self.client.head_bucket(Bucket=self.bucket)


def make_storage(base_dir, is_prod):
    """Pick the backend from the environment. In production a throw-away disk is refused unless you say it is OK."""
    if (os.environ.get("S3_BUCKET") or "").strip():
        missing = [k for k in ("S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY") if not (os.environ.get(k) or "").strip()]
        if missing: raise RuntimeError("S3_BUCKET is set but these are missing: " + ", ".join(missing))
        return S3Storage()
    root = (os.environ.get("UPLOAD_DIR") or "").strip()
    if is_prod and not root and os.environ.get("ALLOW_EPHEMERAL_UPLOADS") != "1":
        raise RuntimeError(
            "No permanent place for uploaded files is configured. Render's disk is erased on every deploy/restart, "
            "so every uploaded document and Lawyer ID would be lost. Set S3_BUCKET (+ S3_ACCESS_KEY_ID, "
            "S3_SECRET_ACCESS_KEY, S3_ENDPOINT_URL), or attach a Persistent Disk and set UPLOAD_DIR=/var/data/uploads. "
            "For a short test only, you can set ALLOW_EPHEMERAL_UPLOADS=1.")
    return LocalStorage(root or os.path.join(base_dir, "uploads"))
