# SMTP & OTP Configuration Guide

This guide helps you set up real OTP delivery via email for MDB authentication.

## Quick Setup Options

### Option 1: Gmail (Recommended for Testing)

1. **Create a Gmail App Password:**
   - Go to [Google Account](https://myaccount.google.com)
   - Select "Security" in left sidebar
   - Enable "2-Step Verification" if not already enabled
   - Click "App passwords"
   - Select "Mail" and "Windows Computer" (or your OS)
   - Generate password (16-character string)

2. **Update your `.env.local`:**
   ```bash
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-16-char-app-password
   SMTP_FROM=your-email@gmail.com
   SMTP_SECURE=false
   ```

3. Restart dev server: `npm run dev`

---

### Option 2: Brevo (Free - 300 emails/day)

1. **Create Brevo Account:**
   - Sign up at [brevo.com](https://www.brevo.com)
   - Verify your email

2. **Get SMTP Credentials:**
   - Go to Settings → SMTP & API
   - Copy SMTP credentials

3. **Update `.env.local`:**
   ```bash
   SMTP_HOST=smtp-relay.brevo.com
   SMTP_PORT=587
   SMTP_USER=your-brevo-email@example.com
   SMTP_PASS=your-brevo-smtp-key
   SMTP_FROM=noreply@yourdomain.com
   SMTP_SECURE=false
   ```

---

### Option 3: SendGrid

1. **Create SendGrid Account:** [sendgrid.com](https://sendgrid.com)
2. **Generate API Key:** Settings → API Keys
3. **Update `.env.local`:**
   ```bash
   SMTP_HOST=smtp.sendgrid.net
   SMTP_PORT=587
   SMTP_USER=apikey
   SMTP_PASS=SG.xxxxx-your-api-key
   SMTP_FROM=noreply@yourdomain.com
   SMTP_SECURE=false
   ```

---

### Option 4: Node Mailer Default (Ethereal - For Testing)

For quick testing without real email:

1. **Auto-generate test credentials:**
   ```bash
   npx nodemailer-test
   ```

2. It will generate test SMTP credentials automatically

---

## Environment Setup

Your `.env.local` file should look like:

```bash
# OTP Delivery
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@example.com
SMTP_SECURE=false

# Database
DATABASE_URL=file:./data/mdb-db.json

# Auth Secret
AUTH_SECRET=your-random-secret-min-32-chars

# AI (Optional)
OPENAI_API_KEY=sk-xxxxx
```

---

## Testing OTP Delivery

1. Start dev server: `npm run dev`
2. Go to http://localhost:3000/login
3. Enter any email address
4. Click "Continue with email"
5. Check your inbox for the OTP code
6. Enter code to complete login

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "OTP delivery not configured" | Fill all SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM in `.env.local` |
| Gmail says "Less secure app access" | Use [App Passwords](https://myaccount.google.com/apppasswords) instead |
| Email not arriving | Check spam folder, verify sender is allowed in email provider |
| Port 465 vs 587 | Port 587 is TLS (set SMTP_SECURE=false), Port 465 is SSL (set SMTP_SECURE=true) |

---

## Production Deployment

For production, use:
- **AWS SES** for high volume
- **SendGrid** or **Mailgun** for reliability
- Never commit `.env.local` to git (add to `.gitignore`)
- Use environment variables in your hosting provider's dashboard
