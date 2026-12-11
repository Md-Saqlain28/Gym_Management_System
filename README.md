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
   npx prisma migrate dev
   npm run owner:create
   npm run dev
   ```
   Verify the API is running at `http://localhost:5000/api/health`.

   `owner:create` prompts for the owner's name, email, and mobile number. It prints a temporary password once. Before signing in, run `npm run owner:setup-mfa` locally and enter the displayed secret into an authenticator app. The owner then signs in with password plus code and changes the temporary password; that change ends all current sessions. The owner invites trainers through `POST /api/owner/trainers`. In development, invitation links are printed in the backend console. Production invitations require `RESEND_API_KEY`, `INVITE_FROM_EMAIL`, and `FRONTEND_URL`.

   If the owner loses account access, a developer with server environment access can run `npm run owner:recover`, confirm `RECOVER OWNER`, and set a new password and authenticator. This is the only recovery path that bypasses 2FA. It revokes all owner sessions and records a recovery event in `login_audit`. The setup secret appears only in that local terminal; keep it out of chat, email, and the repository.

## Integration Test Database

Integration tests create and delete test accounts, memberships, attendance records, and audit entries. Run them only against a disposable PostgreSQL test database, never the live Neon URL. Point `DATABASE_URL` at that test database, apply migrations with `npx prisma migrate deploy`, then run `npm test` from `backend`. In PowerShell, restore the usual value afterward with `Remove-Item Env:DATABASE_URL`.

## Status

See `progress.txt` for phase-by-phase implementation progress.
