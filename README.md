# IronLog

Train. Track. Return. — Web-based gym attendance, membership, streak, QR check-in, and payment system with separate Trainer and Member interfaces.

## Local Setup

1. **Backend**
   ```powershell
   cd backend
   npm install
   copy .env.example .env
   # Update DATABASE_URL, JWT_SECRET, and ENCRYPTION_KEY in backend/.env
   # Generate ENCRYPTION_KEY locally: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   npx prisma migrate deploy
   npm run owner:create
   npm run dev
   ```
   Verify the API is running at `http://localhost:5000/api/health`.

   `owner:create` prompts for the owner's name, email, and mobile number. It prints a temporary password once. Before signing in, run `npm run owner:setup-mfa` locally and enter the displayed secret into an authenticator app. The owner then signs in with password plus code and changes the temporary password; that change ends all current sessions. The owner invites trainers through `POST /api/owner/trainers`. In development, invitation links are printed in the backend console. Production invitations require `RESEND_API_KEY`, `INVITE_FROM_EMAIL`, and `FRONTEND_URL`.

   If the owner loses account access, a developer with server environment access can run `npm run owner:recover`, confirm `RECOVER OWNER`, and set a new password and authenticator. This is the only recovery path that bypasses 2FA. It revokes all owner sessions and records a recovery event in `login_audit`. The setup secret appears only in that local terminal; keep it out of chat, email, and the repository.

## Payments and reminders

Cash, UPI, and card memberships can be recorded manually. Online payments use Razorpay Payment Links that expire after seven days. Put test-mode `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in the backend environment. Configure Razorpay to send `payment.captured` events to `https://<backend-domain>/api/payments/webhook`. The signed webhook checks the amount and creates the membership once. Online receipts use `ONL-<payment-id>` and are assigned only after successful capture. New online members are saved without an active membership until payment is confirmed.

The backend schedules expiry reminders at 09:00 Asia/Kolkata. Dashboard alerts work without email credentials. Optional member reminder emails and the owner digest use Resend when `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (or `INVITE_FROM_EMAIL`) are set; SMTP settings remain a fallback. Set `OWNER_ALERT_EMAIL` for the owner digest. Trainers can open a pre-filled WhatsApp reminder and log that it was sent; WhatsApp delivery is manual. Do not put real keys or credentials in this repository.

## Production release notes

Set `CORS_ORIGIN` to the exact frontend origin and `FRONTEND_URL` to the frontend base URL. For production, route `/api/*` through a same-origin Vercel rewrite to the backend and set `VITE_API_URL=/api`; this keeps the strict session cookie same-site. Set the backend environment variables in the backend host dashboard. Apply pending migrations only after confirming the target database and owner bootstrap plan; the owner migration disables legacy admin rows that have no owner contact details. Use a paid always-on backend service for reliable scheduled jobs.

For database recovery, enable the backup/PITR option available for the production Neon project, record the retention window, and periodically test restoring to a separate database before relying on it. Never test restoration against the live database.

The service worker caches only the app shell and static assets. API responses and member information are never cached, so member actions still need a network connection.

## Integration Test Database

Integration tests create and delete test accounts, memberships, attendance, payment and reminder records, and audit entries. Run them only against a disposable PostgreSQL test database, never the live Neon URL. Point `DATABASE_URL` at that test database, apply migrations with `npx prisma migrate deploy`, then run `npm test` from `backend`. In PowerShell, restore the usual value afterward with `Remove-Item Env:DATABASE_URL`.

For a local Docker test database, start Docker Desktop and run a disposable PostgreSQL container on a local-only port. Keep the test database separate from every production connection string.

Frontend smoke check: run `npm run build` from `frontend`. The Vite build produces a standalone scanner bundle and a small initial application bundle.

## Status

See `progress.txt` for phase-by-phase implementation progress.
