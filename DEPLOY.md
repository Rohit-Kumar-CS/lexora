# Lexora ko live karne ki guide (Render)

Ek hi project ab live hota hai: website + Admin Portal (`/admin`) + ek PostgreSQL database + permanent disk (uploads ke liye).

## A. Aapko ye cheezein chahiye (inputs)

| # | Kya | Kahan se | Kab chahiye |
|---|---|---|---|
| 1 | GitHub account | github.com | code upload ke liye |
| 2 | Render account + card/UPI payment | render.com | website + database ke liye. Kharcha lagbhag: web Starter ~$7/mo + Postgres basic-256mb ~$6/mo + 1 GB disk ~$0.25/mo (render.com/pricing par dekh lo) |
| 3 | **Naya** Groq API key | console.groq.com | AI assistant. Purani key badal do, kyunki purani zip me thi |
| 4 | Admin ka username + password (10+ characters) | aap khud sochoge | admin login |
| 5 | Email bhejne wala account | Gmail + App Password (testing). Real users ke liye Brevo / Resend / Amazon SES | forgot-password code bhejne ke liye |
| 6 | BASE_URL | deploy ke baad Render deta hai, jaise `https://lexora.onrender.com` | email links |
| 7 | (baad me) TURN server | Metered / Twilio / coturn | video call har network par chalne ke liye |

## B. Steps

**1. Purani keys badlo.** Purani zip me `.env` files thi. Groq key, Gmail app password naya bana lo. `SECRET_KEY` Render khud banata hai.

**2. GitHub par daalo.** Is zip ka `lexora/` folder khol kar uske ANDAR ki files (jahan `app.py` hai) ek **private** repo me daalo, `app.py` repo ke root me hona chahiye.
```bash
cd lexora
git init && git add . && git commit -m "Lexora live version"
git branch -M main && git remote add origin https://github.com/<aapka-naam>/lexora.git && git push -u origin main
```
`.env` apne aap ignore hoti hai (`.gitignore`). Check karo ki GitHub par `.env` nahi gayi.

**3. Render par Blueprint banao.** Render dashboard, New, Blueprint, apna repo chuno. Render `render.yaml` padh kar database, website aur disk banayega aur ye values puchega:
`ADMIN_USERNAME`, `ADMIN_PASSWORD`, `GROQ_API_KEY`, `BASE_URL` (abhi `https://lexora.onrender.com` likh do, baad me sahi karna), `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`. Phir Apply.

**4. Pehla check.** Deploy "Live" hone ke baad:
- `https://<aapka-url>/healthz` kholo, "ok" dikhna chahiye.
- `https://<aapka-url>/admin/` par admin login karo, "Account" me password badlo, aur Render me `ADMIN_PASSWORD` setting **delete** kar do.
- Render me `BASE_URL` ko asli URL par set kar do.

**5. Ye test zaroor karo (isi se pata chalega ki purani problems khatam hui).**
1. Ek lawyer register karo (Lawyer ID ke saath) aur ek client register karo.
2. `/admin` me lawyer "Waiting" dikhna chahiye, ID khulni chahiye, Approve karo, lawyer ke dashboard par "Verified" aana chahiye.
3. Render me Manual Deploy / Restart karo. **Dono accounts abhi bhi rahne chahiye.** Document upload karo, phir se deploy karo, document abhi bhi khulna chahiye.
4. Forgot password se 6-digit code email me aana chahiye.
5. Do alag phones/networks se video call try karo. Na chale to TURN set karo (`TURN_URL`, `TURN_USER`, `TURN_PASS`).

**6. (Optional) Apna domain.** Render, Settings, Custom Domains. Phir `BASE_URL` badlo.

## C. Kuch zaroori baatein

* **Free plans real users ke liye nahi.** Free web service 15 min baad so jati hai aur disk nahi le sakti. Free Postgres 30 din baad delete ho jata hai. Isliye `render.yaml` me paid plans hain.
* **Backup:** database ka backup/export Render dashboard me dekho (paid Postgres me hota hai) aur kabhi kabhi khud bhi export karo. Disk ki files ka alag backup socho.
* **Files S3 bucket me rakhni ho** (Cloudflare R2, Supabase Storage, Backblaze B2): `render.yaml` se `disk` hatao aur `UPLOAD_DIR` ki jagah `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` set karo.
* **Launch se pehle:** Privacy Policy aur Terms ke page, data delete karne ka tareeka (India ka DPDP Act 2023 dekho), aur AI par "ye legal advice nahi hai" ka note. Kisi jaankaar se check karwa lo.
* **Email:** Gmail App Password sirf testing ke liye theek hai. Real users ke liye Brevo/Resend/SES + apna domain.

## D. Agar deploy fail ho to (Render, Logs)

| Error message | Matlab |
|---|---|
| `SECRET_KEY is missing or too weak` | `SECRET_KEY` setting 32+ characters ki chahiye |
| `DATABASE_URL is not set` | Database se connection string nahi judi. Blueprint se deploy karo |
| `No permanent place for uploaded files is configured` | `UPLOAD_DIR=/var/data/uploads` aur disk, ya `S3_BUCKET` set karo |
| `No admin account exists yet` (warning) | `ADMIN_USERNAME` aur `ADMIN_PASSWORD` set karo, phir redeploy |
| `ADMIN_PASSWORD must be at least 10 characters` | Password lamba karo |

Admin password bhool gaye: naya `ADMIN_PASSWORD` + `ADMIN_RESET=1` set karo, redeploy karo, login karo, phir `ADMIN_RESET` hata do.
