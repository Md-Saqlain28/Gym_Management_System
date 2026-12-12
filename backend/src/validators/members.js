const { z } = require('zod');

const planEnum = z.enum(['monthly', '6 months', 'yearly', 'custom']);
const paymentModeEnum = z.enum(['cash', 'upi', 'card', 'online']);

const createMemberSchema = z.object({
  member_code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(100),
  mobile: z.string().trim().min(8).max(15),
  email: z.string().trim().email().max(150).optional().nullable(),
  age: z.coerce.number().int().min(10).max(120).optional().nullable(),
  sex: z.enum(['M', 'F', 'O']).optional().nullable(),
  receipt_no: z.string().trim().min(1).max(20),
  plan_name: planEnum,
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  custom_days: z.coerce.number().int().min(1).optional(),
  amount: z.coerce.number().positive().max(99999999.99),
  payment_mode: paymentModeEnum,
});

const updateMemberSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  mobile: z.string().trim().min(8).max(15).optional(),
  email: z.string().trim().email().max(150).optional().nullable(),
  age: z.coerce.number().int().min(10).max(120).optional().nullable(),
  sex: z.enum(['M', 'F', 'O']).optional().nullable(),
});

const extendMembershipSchema = z.object({
  receipt_no: z.string().trim().min(1).max(20),
  plan_name: planEnum,
  custom_days: z.coerce.number().int().min(1).optional(),
  amount: z.coerce.number().positive().max(99999999.99),
  payment_mode: paymentModeEnum,
});

module.exports = {
  createMemberSchema,
  updateMemberSchema,
  extendMembershipSchema,
};
