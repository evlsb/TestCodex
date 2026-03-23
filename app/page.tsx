import Link from 'next/link';
import { prisma } from '@/lib/prisma';

export default async function HomePage() {
  const [usersCount, keysCount, inboundsCount] = await Promise.all([
    prisma.user.count(),
    prisma.apiKey.count(),
    prisma.inbound.count({ where: { isActive: true } }),
  ]);

  return (
    <>
      <section className="hero">
        <div className="heroGrid">
          <div className="heroCard stack">
            <div>
              <h1>Next.js приложение для выпуска ключей через 3x-ui</h1>
              <p>
                Пользователи самостоятельно регистрируются, выпускают ключи в разрешённых inbound&apos;ах и видят
                только свои конфиги. Администратор управляет пользователями, inbound&apos;ами и всеми выпущенными ключами.
              </p>
            </div>
            <div className="actionsRow">
              <Link href="/register" className="buttonLink">
                Создать аккаунт
              </Link>
              <Link href="/login" className="buttonLink secondaryLink">
                Войти
              </Link>
            </div>
          </div>
          <div className="metricGrid">
            <div className="metric">
              <strong>{usersCount}</strong>
              <span className="muted">зарегистрированных пользователей</span>
            </div>
            <div className="metric">
              <strong>{keysCount}</strong>
              <span className="muted">ключей в базе данных</span>
            </div>
            <div className="metric">
              <strong>{inboundsCount}</strong>
              <span className="muted">активных inbound&apos;ов доступно</span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid two">
        <article className="card stack">
          <h2>Что реализовано</h2>
          <ul>
            <li>Регистрация и логин по email/паролю.</li>
            <li>Привязка сессий к базе данных.</li>
            <li>Выпуск ключа в выбранный inbound через API панели 3x-ui.</li>
            <li>Хранение выпущенных ключей, статусов и subscription URL в БД.</li>
            <li>Изолированный доступ: обычный пользователь видит только свои ключи.</li>
          </ul>
        </article>
        <article className="card stack">
          <h2>Возможности администратора</h2>
          <ul>
            <li>Автоматическое создание первого администратора из переменных окружения.</li>
            <li>Переключение ролей пользователей.</li>
            <li>Добавление и отключение inbound&apos;ов.</li>
            <li>Просмотр и отзыв любых выпущенных ключей.</li>
          </ul>
        </article>
      </section>
    </>
  );
}
