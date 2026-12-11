const { z } = require('zod');

const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(150),
  password: z.string().min(1).max(200),
});

const memberVerifySchema = z.object({
  member_code: z.string().trim().min(1),
  name: z.string().trim().min(1),
});

const memberSetupPasswordSchema = z.object({
  member_code: z.string().trim().min(1),
  otp: z.string().trim().length(6),
  password: z.string().min(6),
});

const memberLoginSchema = z.object({
  member_code: z.string().trim().min(1),
  password: z.string().min(1),
});

module.exports = {
  adminLoginSchema,
  memberVerifySchema,
  memberSetupPasswordSchema,
  memberLoginSchema,
};
