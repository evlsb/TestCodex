import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const COOKIE_NAME = 'session-token';
const ONE_WEEK = 60 * 60 * 24 * 7;

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error('AUTH_SECRET is not configured');
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string, role: Role) {
  const sessionToken = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + ONE_WEEK * 1000);

  await prisma.appSession.create({
    data: {
      token: sessionToken,
      userId,
      expiresAt,
    },
  });

  const jwt = await new SignJWT({ sessionToken, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ONE_WEEK}s`)
    .sign(getSecret());

  const store = await cookies();
  store.set(COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;

  if (raw) {
    try {
      const verified = await jwtVerify(raw, getSecret());
      const sessionToken = verified.payload.sessionToken as string;
      await prisma.appSession.deleteMany({ where: { token: sessionToken } });
    } catch {
      // ignore invalid session cleanup
    }
  }

  store.delete(COOKIE_NAME);
}

export async function getCurrentUser() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) {
    return null;
  }

  try {
    const verified = await jwtVerify(raw, getSecret());
    const sessionToken = verified.payload.sessionToken as string;
    const session = await prisma.appSession.findUnique({
      where: { token: sessionToken },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await prisma.appSession.delete({ where: { token: sessionToken } });
      }
      store.delete(COOKIE_NAME);
      return null;
    }

    return session.user;
  } catch {
    store.delete(COOKIE_NAME);
    return null;
  }
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== Role.ADMIN) {
    redirect('/dashboard');
  }
  return user;
}

export async function ensureAdminSeeded() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== Role.ADMIN) {
      await prisma.user.update({ where: { email }, data: { role: Role.ADMIN } });
    }
    return;
  }

  await prisma.user.create({
    data: {
      email,
      name: 'Administrator',
      role: Role.ADMIN,
      passwordHash: await hashPassword(password),
    },
  });
}
