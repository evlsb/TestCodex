import type { Metadata } from 'next';
import Link from 'next/link';
import { ensureAdminSeeded, getCurrentUser } from '@/lib/auth';
import { logoutAction } from '@/lib/actions';
import './globals.css';

export const metadata: Metadata = {
  title: '3x-ui Self-Service',
  description: 'Панель самообслуживания для управления VPN-ключами через 3x-ui',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await ensureAdminSeeded();
  const user = await getCurrentUser();

  return (
    <html lang="ru">
      <body>
        <main>
          <header className="topBar">
            <Link href={user ? (user.role === 'ADMIN' ? '/admin' : '/dashboard') : '/'}>
              <strong>3x-ui Self-Service</strong>
            </Link>
            <div className="topNav">
              {user ? (
                <>
                  <span className="muted">{user.email}</span>
                  <Link href="/dashboard">Кабинет</Link>
                  {user.role === 'ADMIN' ? <Link href="/admin">Админка</Link> : null}
                  <form action={logoutAction}>
                    <button type="submit" className="secondary">
                      Выйти
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login">Вход</Link>
                  <Link href="/register">Регистрация</Link>
                </>
              )}
            </div>
          </header>
          {children}
        </main>
      </body>
    </html>
  );
}
