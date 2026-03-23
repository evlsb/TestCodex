'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Role } from '@prisma/client';
import { z } from 'zod';
import {
  createSession,
  destroySession,
  ensureAdminSeeded,
  hashPassword,
  requireAdmin,
  requireUser,
  verifyPassword,
} from '@/lib/auth';
import { create3xUiClient, delete3xUiClient } from '@/lib/3xui';
import { prisma } from '@/lib/prisma';
import { buildClientEmail } from '@/lib/utils';

const registerSchema = z.object({
  email: z.string().email('Укажите корректный email'),
  name: z.string().min(2, 'Имя должно быть длиннее 1 символа').max(64).optional(),
  password: z.string().min(8, 'Пароль должен быть не короче 8 символов'),
});

const loginSchema = registerSchema.pick({ email: true, password: true });

const createKeySchema = z.object({
  name: z.string().min(2, 'Название ключа должно быть не короче 2 символов').max(64),
  inboundId: z.string().min(1, 'Выберите inbound'),
});

const inboundSchema = z.object({
  panelId: z.coerce.number().int().positive(),
  name: z.string().min(2).max(64),
  description: z.string().max(160).optional(),
});

export async function registerAction(formData: FormData) {
  await ensureAdminSeeded();
  const values = registerSchema.parse({
    email: formData.get('email'),
    name: formData.get('name') || undefined,
    password: formData.get('password'),
  });

  const exists = await prisma.user.findUnique({ where: { email: values.email } });
  if (exists) {
    throw new Error('Пользователь с таким email уже существует');
  }

  const user = await prisma.user.create({
    data: {
      email: values.email,
      name: values.name,
      passwordHash: await hashPassword(values.password),
    },
  });

  await createSession(user.id, user.role);
  redirect('/dashboard');
}

export async function loginAction(formData: FormData) {
  await ensureAdminSeeded();
  const values = loginSchema.parse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  const user = await prisma.user.findUnique({ where: { email: values.email } });
  if (!user || !(await verifyPassword(values.password, user.passwordHash))) {
    throw new Error('Неверный email или пароль');
  }

  await createSession(user.id, user.role);
  redirect(user.role === Role.ADMIN ? '/admin' : '/dashboard');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}

export async function createKeyAction(formData: FormData) {
  const user = await requireUser();
  const values = createKeySchema.parse({
    name: formData.get('name'),
    inboundId: formData.get('inboundId'),
  });

  const inbound = await prisma.inbound.findFirst({
    where: { id: values.inboundId, isActive: true },
  });

  if (!inbound) {
    throw new Error('Inbound не найден или отключен');
  }

  const clientEmail = buildClientEmail(user.email, values.name);
  const result = await create3xUiClient(inbound.panelId, clientEmail, values.name);

  await prisma.apiKey.create({
    data: {
      userId: user.id,
      inboundId: inbound.id,
      name: values.name,
      clientEmail,
      clientId: result.clientId,
      subscriptionUrl: result.subscriptionUrl,
      rawResponse: JSON.stringify(result.panelResponse),
    },
  });

  revalidatePath('/dashboard');
}

export async function revokeKeyAction(formData: FormData) {
  const user = await requireUser();
  const keyId = z.string().parse(formData.get('keyId'));

  const apiKey = await prisma.apiKey.findFirst({
    where: {
      id: keyId,
      ...(user.role === Role.ADMIN ? {} : { userId: user.id }),
    },
    include: { inbound: true },
  });

  if (!apiKey) {
    throw new Error('Ключ не найден');
  }

  await delete3xUiClient(apiKey.inbound.panelId, apiKey.clientId);

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: {
      status: 'REVOKED',
      revokedAt: new Date(),
    },
  });

  revalidatePath('/dashboard');
  revalidatePath('/admin');
}

export async function createInboundAction(formData: FormData) {
  await requireAdmin();
  const values = inboundSchema.parse({
    panelId: formData.get('panelId'),
    name: formData.get('name'),
    description: formData.get('description') || undefined,
  });

  await prisma.inbound.create({
    data: values,
  });

  revalidatePath('/admin');
}

export async function toggleInboundAction(formData: FormData) {
  await requireAdmin();
  const inboundId = z.string().parse(formData.get('inboundId'));

  const inbound = await prisma.inbound.findUnique({ where: { id: inboundId } });
  if (!inbound) {
    throw new Error('Inbound не найден');
  }

  await prisma.inbound.update({
    where: { id: inboundId },
    data: { isActive: !inbound.isActive },
  });

  revalidatePath('/admin');
  revalidatePath('/dashboard');
}

export async function promoteUserAction(formData: FormData) {
  await requireAdmin();
  const userId = z.string().parse(formData.get('userId'));
  const role = z.enum(['USER', 'ADMIN']).parse(formData.get('role'));

  await prisma.user.update({ where: { id: userId }, data: { role } });
  revalidatePath('/admin');
}
