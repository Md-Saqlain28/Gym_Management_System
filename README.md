# IronLog

Train. Track. Return. — Web-based gym attendance, membership, streak, QR check-in, and payment system with separate Trainer and Member interfaces.

## Local Setup

1. **Backend**
   ```powershell
   cd backend
   npm install
   copy .env.example .env
   # Update DATABASE_URL, JWT_SECRET, and ENCRYPTION_KEY in backend/.env
   npx prisma migrate dev
   npm run owner:create
   npm run dev
   ```
   Verify the API is running at `http://localhost:5000/api/health`.

   `owner:create` prompts for the owner's name, email, and mobile number. It prints a temporary password once; sign in and change it immediately. The owner invites trainers through `POST /api/owner/trainers`. In development, invitation links are printed in the backend console. Production invitations require `RESEND_API_KEY`, `INVITE_FROM_EMAIL`, and `FRONTEND_URL`.

## Status

See `progress.txt` for phase-by-phase implementation progress.
