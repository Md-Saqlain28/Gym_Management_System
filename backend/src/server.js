require('dotenv').config();
const app = require('./app');
const { scheduleExpiryReminders } = require('./jobs/expiryReminders');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  scheduleExpiryReminders();
});
