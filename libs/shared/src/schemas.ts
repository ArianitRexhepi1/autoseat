import { z } from 'zod';
import { STRATEGIES } from './constants';

export const createJobSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  strategy: z.enum(STRATEGIES as unknown as [string, ...string[]], {
    errorMap: () => ({ message: `Strategy must be one of: ${STRATEGIES.join(', ')}` }),
  }),
  ticketCount: z.number().int().min(1).max(10).default(1),
  maxPrice: z.number().optional(),
  minRating: z.number().min(0).max(5).optional(),
});

export const loginSchema = z.object({
  username: z.string().min(3).max(50),
  password: z.string().min(6).max(100),
});

export const registerSchema = z.object({
  username: z.string().min(3).max(50),
  password: z.string().min(6).max(100),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
});
