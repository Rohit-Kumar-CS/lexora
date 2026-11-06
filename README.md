# Lexora – Smart Legal Case Management System
Stack (as per MCA project PPT): HTML, CSS, JavaScript, Bootstrap · Python/Flask · SQLAlchemy (PostgreSQL live, SQLite on your own computer) ·
Flask-Login, Flask-WTF · Groq API (LLaMA) · Git/GitHub, Render.

## Run locally
```bash
python -m venv venv && source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # then edit .env (GROQ_API_KEY, ADMIN_USERNAME, ADMIN_PASSWORD ...)
flask --app app run --debug                           # http://127.0.0.1:5000   (admin portal: http://127.0.0.1:5000/admin)
```
Tables and the first admin are created automatically when the app starts. Without `DATABASE_URL` it uses a local SQLite file (`instance/lexora.db`).
To go live, follow **DEPLOY.md**.

## Database and files
| What | Where |
|---|---|
| users, cases, timelines, messages, calls, document metadata, Lawyer ID requests, admin accounts, audit log | ONE database: PostgreSQL (`DATABASE_URL`) on the live site, SQLite file `instance/lexora.db` locally |
| uploaded documents, Lawyer IDs, profile photos | `storage.py`: an S3-compatible bucket (`S3_BUCKET`) or a folder (`UPLOAD_DIR`, a Persistent Disk on Render, `uploads/` locally) |
Render erases normal disk files on every deploy and restart, so the live site REFUSES to start without `DATABASE_URL` and a permanent place for files.

## Frame -> file map
| Figma frame | Template | JS |
|---|---|---|
| Home | templates/home.html | static/js/home.js |
| Secure login | templates/login.html | static/js/login.js |
| Registration | templates/register.html | static/js/register.js |
| Lawyer dashboard | templates/lawyer_dashboard.html | static/js/dashboard.js |
| Client dashboard | templates/client_dashboard.html | static/js/dashboard.js |
| Case management | templates/case_management.html | static/js/case_management.js |
| Add new case (+ document upload) | templates/add_case.html | static/js/add_case.js |
| Case detail and tracking | templates/case_detail.html | static/js/case_detail.js |
| Lawyer directory | templates/lawyer_directory.html | static/js/lawyer_directory.js |
| AI legal assistant | templates/ai_assistant.html | static/js/ai_assistant.js |
Shared: base_public / base_auth / base_app layouts, `static/css/lexora.css`, `static/js/common.js`.

## Video calls
WebRTC, peer-to-peer. Flask only stores the call + offer/answer/ICE signals (tables `call`, `call_signal`).
Needs HTTPS (Render gives this) or `localhost`. Uses Google's public STUN servers. If calls fail on
strict office/mobile networks, add a TURN server via env vars `TURN_URL`, `TURN_USER`, `TURN_PASS`.


## Reopening a case
A lawyer can reopen a solved case (button on the case page): reason required, choose the stage to resume from, optional new hearing date and priority.
The case becomes Pending again with a blue "Reopened" badge, a timeline entry is added and the client gets a chat message.



## AI assistant
Lawyers and clients can pick any of *their own* cases (or "General") in the dropdown. The AI receives the case details, recent timeline and document **names** (not file contents) and answers in plain language for clients, professionally for lawyers.

## Hearing notifications
Shown in each user's own **Profile** (upcoming hearings with a countdown). The bell in the top bar shows how many hearings fall in the next 7 days and opens that section.





## AI assistant
Uses Groq over plain HTTPS. `llama-3.3-70b-versatile` was retired on 16 Aug 2026; the default is now `openai/gpt-oss-120b`.
If a model is ever retired again, the app asks Groq which models are available and switches automatically.

## Profile photos
Every user can add a photo (JPG/PNG/WEBP, max 3 MB) on their Profile page. Lawyer photos appear in the directory and chats; client photos stay private.

## Lawyer ID verification (Admin Portal at /admin)
A lawyer uploads a Lawyer ID (PDF/JPG/PNG, max 8 MB) at registration or later from the dashboard. That request shows up in the **Admin Portal** (`/admin`, part of this app, own login table) where an admin approves or rejects it. The website itself has no admin screen, so nobody can verify themselves.
The lawyer sees the result on their dashboard / Verification page.
* First admin: set `ADMIN_USERNAME` + `ADMIN_PASSWORD` (created at start-up). Or: `flask --app app create-admin`. Forgot the password: `flask --app app set-admin-password`, or `ADMIN_PASSWORD` + `ADMIN_RESET=1` (see `.env.example`).
* Admin can approve / reject (reason is shown to the lawyer) / remove verification / delete a lawyer. Every decision is logged. Login is locked after 5 wrong tries (15 minutes), sessions last 8 hours, and pages use a strict Content-Security-Policy.

## Forgot password (6-digit code)
`/forgot-password` -> user types their email or mobile number -> a 6-digit code (valid 10 minutes, 5 tries, max 3 codes per 15 minutes) goes to **that user's own**
registered email or phone -> `/reset-password` -> new password. Only a keyed hash of the code is stored.
Delivery depends on the settings: `MAIL_*` (email), `SMS_PROVIDER=twilio` + `TWILIO_*` (SMS). `SHOW_RESET_CODE=1` (code shown on screen) works **only on your own computer**; the live site ignores it.
`MAIL_USERNAME`/`MAIL_PASSWORD` are the *sender* account, not any user's login.

## Troubleshooting
Run `flask --app app check` (add `--mail-to you@gmail.com` or `--sms-to 98765xxxxx` to send a test). It shows the database, the file storage, email/SMS and AI settings.
Health check for the host: `/healthz`.

## Deleting a lawyer account
A lawyer can delete their **own** account on their Profile page (bottom, "Delete my account"). It needs their password, the word `DELETE` and a tick.
This permanently removes the lawyer **and their cases (with timelines), every document uploaded to those cases, chat messages, calls, reset codes, Lawyer ID and photo**.
Their clients stay, but lose those cases. Files are removed from storage after the database change succeeded.
The Admin Portal can also delete any lawyer.

## Settings
Everything is configured with environment variables. On your computer they are read from `.env` next to `app.py` (see `.env.example`); on Render type them in the dashboard.

