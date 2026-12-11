const express = require('express');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { checkInMember, checkOutMember } = require('../services/attendance');

const router = express.Router();
router.use(authenticate, requireRole('member'));

router.post('/check-in', async (req, res, next) => {
  try {
    const record = await checkInMember(req.user.id);
    return res.status(201).json({ attendance: record });
  } catch (err) {
    return next(err);
  }
});

router.post('/check-out', async (req, res, next) => {
  try {
    const record = await checkOutMember(req.user.id);
    return res.status(200).json({ attendance: record });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
