import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card, Field } from '@/components/forms';
import { getCurrentUser } from '@/lib/auth';
import { registerAction } from '@/lib/actions';

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.role === 'ADMIN' ? '/admin' : '/dashboard');
  }

  return (
    <div className="authShell">
      <div className="authCard">
        <Card title="Регистрация" description="Создайте учётную запись для самостоятельного выпуска ключей.">
          <form action={registerAction} className="stack">
            <Field label="Имя" name="name" placeholder="Иван" required={false} />
            <Field label="Email" name="email" type="email" placeholder="you@example.com" />
            <Field label="Пароль" name="password" type="password" placeholder="Минимум 8 символов" />
            <button type="submit">Создать аккаунт</button>
          </form>
          <p className="muted">
            Уже есть аккаунт? <Link href="/login">Войти</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
