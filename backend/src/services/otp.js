const crypto = require('crypto');

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

async function sendOtp(mobile, otp) {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[DEV OTP] Mobile: ${mobile} | OTP: ${otp}`);
  }
}

module.exports = { generateOtp, sendOtp };
