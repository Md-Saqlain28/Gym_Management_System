# IronLog

Train. Track. Return. — Web-based gym attendance, membership, streak, QR check-in, and payment system with separate Trainer/Admin and Member interfaces.

## Local Setup

1. **Backend**
   ```powershell
   cd backend
   npm install
   copy .env.example .env
   # Update DATABASE_URL, ADMIN_USERNAME, and ADMIN_PASSWORD in backend/.env
   npx prisma migrate dev
   npm run prisma:seed
   npm run dev
   ```
   Verify the API is running at `http://localhost:5000/api/health`.

## Status

See `progress.txt` for phase-by-phase implementation progress.
