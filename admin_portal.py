"""Lexora Admin Portal (lawyer verification), built into the main app and served at /admin.

Why it is inside the main app: on a real host the website and the portal must share ONE database and ONE place for
uploaded files. Two separate apps that read each other's SQLite files cannot do that on Render.

* Own admin accounts (table admin_user). Lexora lawyers/clients can never log in here, and admins cannot log in to the website.
* Approve / reject / remove verification, delete a lawyer. Every decision is written to admin_audit.
* The first admin is created from the ADMIN_USERNAME / ADMIN_PASSWORD settings (see bootstrap_admin).
"""
import os, time, mimetypes
from datetime import datetime
from functools import wraps

import click
from flask import Blueprint, render_template, request, redirect, url_for, session, flash, abort
from sqlalchemy import select, func
from werkzeug.security import generate_password_hash, check_password_hash

from app import (app, db, User, IdSubmission, deletion_summary, purge_lawyer, storage,
                 too_many_fails, note_fail, clear_fails, LOGIN_WINDOW_MIN)

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")
ADMIN_SESSION_SECONDS = 8 * 3600
DUMMY_HASH = generate_password_hash("not-a-real-password")
MIN_PASSWORD = 10


# ------------------------------------------------------------------ tables
class AdminUser(db.Model):
    __tablename__ = "admin_user"
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(60), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.now)


class AdminAudit(db.Model):
    __tablename__ = "admin_audit"
    id = db.Column(db.Integer, primary_key=True)
    admin = db.Column(db.String(60))
    action = db.Column(db.String(20))
    lawyer_id = db.Column(db.Integer, index=True)
    lawyer_name = db.Column(db.String(130))
    note = db.Column(db.String(300), default="")
    at = db.Column(db.DateTime, default=datetime.now)


# ------------------------------------------------------------------ helpers
def state_of(user, sub):
    if user.verified: return "verified"
    if not sub: return "none"
    return "rejected" if sub.status == "rejected" else "pending"


def lawyer_rows():
    newest = select(func.max(IdSubmission.id)).group_by(IdSubmission.user_id)          # newest ID per lawyer wins
    subs = {s.user_id: s for s in IdSubmission.query.filter(IdSubmission.id.in_(newest)).all()}
    return [{"u": u, "sub": subs.get(u.id), "state": state_of(u, subs.get(u.id))}
            for u in User.query.filter_by(role="lawyer").order_by(User.id.desc()).all()]


def current_admin():
    """The logged-in admin row, or None. Sessions last 8 hours and stop working if the admin account is removed."""
    name, at = session.get("admin"), session.get("admin_at")
    if name and at and time.time() - at < ADMIN_SESSION_SECONDS:
        row = AdminUser.query.filter_by(username=name).first()
        if row: return row
    session.pop("admin", None); session.pop("admin_at", None)
    return None


def admin_required(view):
    @wraps(view)
    def wrapper(*a, **k):
        if not current_admin(): return redirect(url_for("admin.login"))
        return view(*a, **k)
    return wrapper


def _log(action, uid, name, note=""):
    db.session.add(AdminAudit(admin=session.get("admin"), action=action, lawyer_id=uid, lawyer_name=name[:130], note=(note or "")[:300]))
    db.session.commit()


@admin_bp.context_processor
def inject_admin():
    return {"admin_name": session.get("admin")}


@admin_bp.after_request
def admin_headers(resp):
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["X-Frame-Options"] = "SAMEORIGIN"
    if resp.mimetype == "text/html":
        resp.headers["Content-Security-Policy"] = ("default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; "
                                                   "frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'")
    return resp


@admin_bp.errorhandler(400)
def bad_request(e):
    return render_template("admin/error.html", title="Request rejected",
                           text="The form expired or was invalid. Go back, refresh the page and try again."), 400


@admin_bp.errorhandler(404)
def not_found(e):
    return render_template("admin/error.html", title="Not found", text="That page does not exist."), 404


# ------------------------------------------------------------------ login
@admin_bp.route("/")
def index():
    return redirect(url_for("admin.dashboard" if current_admin() else "admin.login"))


@admin_bp.route("/login", methods=["GET", "POST"])
def login():
    if current_admin(): return redirect(url_for("admin.dashboard"))
    if request.method == "POST":
        name, pw = request.form.get("username", "").strip().lower(), request.form.get("password", "")
        b_user, b_ip = f"admin:{name}", f"adminip:{request.remote_addr}"
        if too_many_fails(b_user, 5) or too_many_fails(b_ip, 20):
            flash(f"Too many wrong attempts. Please wait {LOGIN_WINDOW_MIN} minutes and try again.", "danger")
        else:
            row = AdminUser.query.filter_by(username=name).first()
            ok = check_password_hash(row.password_hash if row else DUMMY_HASH, pw) and row is not None
            if ok:
                clear_fails(b_user)
                session["admin"], session["admin_at"] = row.username, time.time()
                return redirect(url_for("admin.dashboard"))
            note_fail(b_user, b_ip)
            flash("Wrong username or password.", "danger")
    return render_template("admin/login.html")


@admin_bp.route("/logout", methods=["POST"])
def logout():
    session.pop("admin", None); session.pop("admin_at", None)
    return redirect(url_for("admin.login"))


# ------------------------------------------------------------------ pages
@admin_bp.route("/dashboard")
@admin_required
def dashboard():
    rows = lawyer_rows()
    counts = {k: sum(r["state"] == k for r in rows) for k in ("pending", "verified", "rejected", "none")}
    counts["all"] = len(rows)
    tab, q = request.args.get("tab", "pending"), request.args.get("q", "").strip().lower()
    shown = [r for r in rows if (tab == "all" or r["state"] == tab) and
             (not q or q in f"{r['u'].first_name} {r['u'].last_name} {r['u'].email} {r['u'].bar_number or ''}".lower())]
    return render_template("admin/dashboard.html", rows=shown, counts=counts, tab=tab, q=q)


@admin_bp.route("/lawyers/<int:uid>")
@admin_required
def lawyer(uid):
    user = User.query.filter_by(id=uid, role="lawyer").first() or abort(404)
    subs = IdSubmission.query.filter_by(user_id=uid).order_by(IdSubmission.id.desc()).all()
    latest = subs[0] if subs else None
    audit = AdminAudit.query.filter_by(lawyer_id=uid).order_by(AdminAudit.id.desc()).limit(10).all()
    return render_template("admin/lawyer.html", u=user, subs=subs, latest=latest, state=state_of(user, latest),
                           audit=audit, fp=deletion_summary(user))


@admin_bp.route("/lawyers/<int:uid>/decision", methods=["POST"])
@admin_required
def decide(uid):
    decision, note = request.form.get("decision"), request.form.get("note", "").strip()[:300]
    back = redirect(url_for("admin.lawyer", uid=uid))
    user = User.query.filter_by(id=uid, role="lawyer").first() or abort(404)
    latest = IdSubmission.query.filter_by(user_id=uid).order_by(IdSubmission.id.desc()).first()
    now = datetime.now()
    if decision == "approve":
        if not latest:
            flash("This lawyer has not submitted an ID yet, so there is nothing to approve.", "danger"); return back
        user.verified = True
        latest.status, latest.review_note, latest.reviewed_at = "approved", "", now
        done = "approved and verified"
    elif decision == "reject":
        if not latest or not note:
            flash("Write a reason so the lawyer knows what to fix.", "danger"); return back
        user.verified = False
        latest.status, latest.review_note, latest.reviewed_at = "rejected", note, now
        done = "rejected"
    elif decision == "revoke":
        user.verified = False
        if latest: latest.status, latest.review_note, latest.reviewed_at = "rejected", note or "Verification was withdrawn by the admin team.", now
        done = "unverified"
    else:
        abort(400)
    db.session.add(AdminAudit(admin=session["admin"], action=decision, lawyer_id=uid, lawyer_name=user.full_name, note=note, at=now))
    db.session.commit()                                   # the decision and its audit line are saved together
    flash(f"{user.full_name} was {done}.", "success")
    return back


@admin_bp.route("/lawyers/<int:uid>/delete", methods=["POST"])
@admin_required
def delete_lawyer(uid):
    """Permanently delete one lawyer. Their cases belong to clients, so those are only removed when explicitly ticked."""
    back = redirect(url_for("admin.lawyer", uid=uid))
    user = User.query.filter_by(id=uid, role="lawyer").first() or abort(404)
    full = user.full_name
    if request.form.get("confirm_email", "").strip().lower() != user.email.lower():
        flash("The email you typed does not match. Nothing was deleted.", "danger"); return back
    fp = deletion_summary(user)
    if fp["cases"] and not request.form.get("with_cases"):
        flash(f'{full} has {fp["cases"]} case(s). Tick "also delete their cases" if you really want them removed. Nothing was deleted.', "danger"); return back
    try:
        purge_lawyer(user)
    except Exception:
        db.session.rollback(); app.logger.exception("delete lawyer failed")
        flash("Something went wrong, so nothing was deleted.", "danger"); return back
    _log("delete", uid, full, f'{fp["cases"]} cases, {fp["documents"]} documents')
    flash(f'{full} was deleted' + (f' together with {fp["cases"]} case(s) and {fp["documents"]} document(s).' if fp["cases"] else "."), "success")
    return redirect(url_for("admin.dashboard", tab="all"))


@admin_bp.route("/ids/<int:sid>")
@admin_required
def id_file(sid):
    row = db.session.get(IdSubmission, sid) or abort(404)
    return storage.send("ids", row.stored_name, as_attachment=request.args.get("dl") == "1",
                        mimetype=mimetypes.guess_type(row.original_name)[0] or "application/octet-stream",
                        download_name=row.original_name)


@admin_bp.route("/account", methods=["GET", "POST"])
@admin_required
def account():
    if request.method == "POST":
        cur, new, again = (request.form.get(k, "") for k in ("current", "new", "again"))
        me = current_admin()
        if not check_password_hash(me.password_hash, cur): flash("Your current password is wrong.", "danger")
        elif len(new) < MIN_PASSWORD: flash(f"The new password must be at least {MIN_PASSWORD} characters.", "danger")
        elif new != again: flash("The two new passwords do not match.", "danger")
        else:
            me.password_hash = generate_password_hash(new); db.session.commit()
            flash("Password changed.", "success")
    return render_template("admin/account.html")


# ------------------------------------------------------------------ first admin + command line
def bootstrap_admin():
    """Create the first admin from ADMIN_USERNAME + ADMIN_PASSWORD (Render's free plan has no shell, so the
    command line below is not available there). To reset a forgotten password: set the new ADMIN_PASSWORD
    together with ADMIN_RESET=1, redeploy, log in, then delete ADMIN_RESET."""
    name, pw = (os.environ.get("ADMIN_USERNAME") or "").strip().lower(), os.environ.get("ADMIN_PASSWORD") or ""
    if not name or not pw:
        if AdminUser.query.count() == 0:
            app.logger.warning("No admin account exists yet. Set ADMIN_USERNAME and ADMIN_PASSWORD to create one.")
        return
    if len(pw) < MIN_PASSWORD:
        app.logger.error("ADMIN_PASSWORD must be at least %d characters. No admin was created.", MIN_PASSWORD); return
    row = AdminUser.query.filter_by(username=name).first()
    if not row:
        db.session.add(AdminUser(username=name, password_hash=generate_password_hash(pw))); db.session.commit()
        app.logger.warning("Admin '%s' created. After your first login, delete ADMIN_PASSWORD from the settings.", name)
    elif os.environ.get("ADMIN_RESET") == "1":
        row.password_hash = generate_password_hash(pw); db.session.commit()
        app.logger.warning("Password of admin '%s' was reset. Delete ADMIN_RESET from the settings now.", name)


@app.cli.command("create-admin")
@click.option("--username", prompt="Admin username")
@click.option("--password", prompt="Password (min 10 characters)", hide_input=True, confirmation_prompt=True)
def create_admin(username, password):
    """Create an admin login for the Admin Portal."""
    username = username.strip().lower()
    if len(password) < MIN_PASSWORD: raise click.ClickException(f"Password must be at least {MIN_PASSWORD} characters.")
    if AdminUser.query.filter_by(username=username).first():
        raise click.ClickException("That admin already exists. Use set-admin-password to change the password.")
    db.session.add(AdminUser(username=username, password_hash=generate_password_hash(password))); db.session.commit()
    click.echo(f"Admin '{username}' created. Log in at /admin")


@app.cli.command("set-admin-password")
@click.option("--username", prompt="Admin username")
@click.option("--password", prompt="New password (min 10 characters)", hide_input=True, confirmation_prompt=True)
def set_admin_password(username, password):
    """Change an admin's password (use this if you forgot it)."""
    if len(password) < MIN_PASSWORD: raise click.ClickException(f"Password must be at least {MIN_PASSWORD} characters.")
    row = AdminUser.query.filter_by(username=username.strip().lower()).first()
    if not row: click.echo("No such admin."); return
    row.password_hash = generate_password_hash(password); db.session.commit()
    click.echo("Password changed.")
