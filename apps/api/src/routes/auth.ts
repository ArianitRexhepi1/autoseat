import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import Redis from 'ioredis';
import { loginSchema, registerSchema, REDIS_KEY_PREFIX } from '@autoseat/shared';
import { validate } from '../middleware/validate.js';
import { createLogger } from '../logger.js';

const logger = createLogger();
export const authRouter = Router();

function getRedis(): Redis {
  return new Redis({
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD ?? undefined,
  });
}

function signToken(userId: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  const expirationSeconds = 86400; // 24h
  return jwt.sign({ userId }, secret, { expiresIn: expirationSeconds });
}

authRouter.post('/register', validate(registerSchema), async (req, res, next) => {
  const redis = getRedis();
  try {
    const { username, password } = req.body as { username: string; password: string };

    const existingUser = await redis.get(`${REDIS_KEY_PREFIX.USER}${username}`);
    if (existingUser) {
      res.status(409).json({ success: false, error: 'Username already exists' });
      return;
    }

    const userId = uuidv4();
    const hashedPassword = await bcrypt.hash(password, 10);

    await redis.set(
      `${REDIS_KEY_PREFIX.USER}${username}`,
      JSON.stringify({ userId, username, password: hashedPassword })
    );

    const token = signToken(userId);
    logger.info({ userId, username }, 'User registered');

    res.status(201).json({
      success: true,
      data: { userId, token },
    });
  } catch (error) {
    next(error);
  } finally {
    await redis.quit();
  }
});

authRouter.post('/login', validate(loginSchema), async (req, res, next) => {
  const redis = getRedis();
  try {
    const { username, password } = req.body as { username: string; password: string };

    const userData = await redis.get(`${REDIS_KEY_PREFIX.USER}${username}`);
    if (!userData) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }

    const user = JSON.parse(userData) as {
      userId: string;
      username: string;
      password: string;
    };

    const passwordValid = await bcrypt.compare(password, user.password);
    if (!passwordValid) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }

    const token = signToken(user.userId);
    logger.info({ userId: user.userId }, 'User logged in');

    res.json({
      success: true,
      data: { userId: user.userId, token },
    });
  } catch (error) {
    next(error);
  } finally {
    await redis.quit();
  }
});
