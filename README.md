# Gym Management System

Web-based gym management system with separate Trainer/Admin and Member interfaces for attendance tracking, memberships, expiry reminders, streaks, QR check-in, and payments.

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
