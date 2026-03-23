import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, Field } from '@/components/forms';
import { getCurrentUser } from '@/lib/auth';
import { loginAction } from '@/lib/actions';

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.role === 'ADMIN' ? '/admin' : '/dashboard');
  }

  return (
    <div className="authShell">
      <div className="authCard">
        <Card title="Вход" description="Войдите, чтобы управлять своими ключами и подписками.">
          <form action={loginAction} className="stack">
            <Field label="Email" name="email" type="email" placeholder="you@example.com" />
            <Field label="Пароль" name="password" type="password" placeholder="••••••••" />
            <button type="submit">Войти</button>
          </form>
          <p className="muted">
            Нет аккаунта? <Link href="/register">Зарегистрироваться</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
