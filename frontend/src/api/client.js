import axios from 'axios';

// Production builds must use Vercel's same-origin API rewrite. A project-level
// VITE_API_URL can accidentally point the live site back at localhost.
const API_URL = import.meta.env.PROD
  ? '/api'
  : import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const client = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const csrf = localStorage.getItem('csrfToken');
  if (csrf) config.headers['X-Ironlog-CSRF'] = csrf;
  return config;
});

export function formatIstDate(dateInput) {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  return d.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' });
}

export const authApi = {
  adminLogin: (data) => client.post('/auth/admin/login', data),
  adminLoginVerify: (data) => client.post('/auth/admin/login/verify', data),
  changeAdminPassword: (data) => client.post('/auth/admin/change-password', data),
  adminLogout: (config) => client.post('/auth/admin/logout', {}, config),
  adminSessions: () => client.get('/auth/admin/sessions'),
  revokeAdminSession: (id) => client.post(`/auth/admin/sessions/${id}/revoke`),
  memberVerify: (data) => client.post('/auth/member/verify', data),
  memberSetupPassword: (data) => client.post('/auth/member/setup-password', data),
  memberLogin: (data) => client.post('/auth/member/login', data),
};

export const adminMembersApi = {
  list: (params) => client.get('/admin/members', { params }),
  get: (id) => client.get(`/admin/members/${id}`),
  create: (data) => client.post('/admin/members', data),
  createPendingPayment: (data) => client.post('/admin/members/pending-payment', data),
  update: (id, data) => client.put(`/admin/members/${id}`, data),
  extend: (id, data) => client.post(`/admin/members/${id}/memberships`, data),
};

export const attendanceApi = {
  checkIn: () => client.post('/attendance/check-in'),
  checkOut: () => client.post('/attendance/check-out'),
  scan: (token) => client.post('/attendance/scan', { token }),
};

export const memberApi = {
  me: () => client.get('/member/me'),
  attendance: (month) => client.get('/member/attendance', { params: { month } }),
  qr: () => client.get('/member/qr'),
};

export const adminAttendanceApi = {
  live: () => client.get('/admin/attendance/live'),
  byDate: (date) => client.get('/admin/attendance', { params: { date } }),
  checkIn: (data) => client.post('/admin/attendance/check-in', data),
  checkOut: (data) => client.post('/admin/attendance/check-out', data),
  entranceQr: () => client.get('/admin/attendance/entrance-qr'),
};

export const ownerApi = {
  trainers: () => client.get('/owner/trainers'),
  inviteTrainer: (data) => client.post('/owner/trainers', data),
  trainerAction: (id, action) => client.post(`/owner/trainers/${id}/${action}`),
  audit: (params) => client.get('/owner/audit', { params }),
};

export const paymentApi = {
  createLink: (data) => client.post('/payments/links', data),
  forMember: (id) => client.get(`/payments/members/${id}`),
};

export const alertsApi = {
  memberships: () => client.get('/alerts/memberships'),
  announcement: () => client.get('/alerts/announcements'),
  publishAnnouncement: (data) => client.post('/alerts/announcements', data),
  removeAnnouncement: (id) => client.delete(`/alerts/announcements/${id}`),
  reminderHistory: (memberId) => client.get(`/alerts/members/${memberId}/reminders`),
  recordReminder: (memberId) => client.post(`/alerts/members/${memberId}/reminders`, {}),
};

export default client;
