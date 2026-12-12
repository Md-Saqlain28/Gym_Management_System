const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const prisma = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const csrfProtection = require('./middleware/csrf');
const { noStore } = require('./middleware/securityHeaders');
const authRoutes = require('./routes/auth');
const adminMemberRoutes = require('./routes/members');
const attendanceRoutes = require('./routes/attendance');
const adminAttendanceRoutes = require('./routes/adminAttendance');
const memberRoutes = require('./routes/member');
const ownerRoutes = require('./routes/owner');
const paymentRoutes = require('./routes/payments');
const alertRoutes = require('./routes/alerts');

const app = express();
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet());
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => req.secure ? next() : res.status(403).json({ error: 'HTTPS is required' }));
}
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(morgan(':method :status :response-time ms'));
app.use(express.json({ verify: (req, res, buffer) => { req.rawBody = Buffer.from(buffer); } }));
app.use(csrfProtection);

app.get('/api/health', async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth/admin', noStore);
app.use('/api/auth', authRoutes);
app.use('/api/owner', noStore, ownerRoutes);
app.use('/api/payments', noStore, paymentRoutes);
app.use('/api/alerts', noStore, alertRoutes);
app.use('/api/admin/members', noStore, adminMemberRoutes);
app.use('/api/attendance', noStore, attendanceRoutes);
app.use('/api/admin/attendance', noStore, adminAttendanceRoutes);
app.use('/api/member', memberRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(errorHandler);

module.exports = app;
