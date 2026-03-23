import { Card, EmptyState, Field, TextArea } from '@/components/forms';
import { createInboundAction, promoteUserAction, revokeKeyAction, toggleInboundAction } from '@/lib/actions';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/utils';

export default async function AdminPage() {
  await requireAdmin();

  const [users, inbounds, keys] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.inbound.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.apiKey.findMany({ include: { user: true, inbound: true }, orderBy: { createdAt: 'desc' } }),
  ]);

  return (
    <div className="stack">
      <section className="pageHeader">
        <div>
          <h1>Административная панель</h1>
          <p>Управляйте пользователями, inbound&apos;ами и выпущенными ключами.</p>
        </div>
      </section>

      <div className="grid two">
        <Card title="Добавить inbound" description="Укажите локальное имя и ID inbound из панели 3x-ui.">
          <form action={createInboundAction} className="stack">
            <Field label="Название" name="name" placeholder="Основной VLESS inbound" />
            <Field label="Panel ID" name="panelId" type="number" placeholder="1" />
            <TextArea label="Описание" name="description" placeholder="Для пользователей из Европы" />
            <button type="submit">Сохранить inbound</button>
          </form>
        </Card>

        <Card title="Inbound'ы" description="Отключённый inbound скрывается из кабинета пользователя, но записи в БД сохраняются.">
          {inbounds.length === 0 ? (
            <EmptyState title="Список пуст" description="Добавьте первый inbound, чтобы пользователи могли выпускать ключи." />
          ) : (
            <div className="stack">
              {inbounds.map((inbound) => (
                <div key={inbound.id} className="card" style={{ padding: 18 }}>
                  <div className="actionsRow" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <h3>{inbound.name}</h3>
                      <p className="muted">panel #{inbound.panelId}</p>
                    </div>
                    <span className={inbound.isActive ? 'badge success' : 'badge danger'}>
                      {inbound.isActive ? 'Активен' : 'Отключён'}
                    </span>
                  </div>
                  {inbound.description ? <p className="muted">{inbound.description}</p> : null}
                  <form action={toggleInboundAction}>
                    <input type="hidden" name="inboundId" value={inbound.id} />
                    <button type="submit" className="secondary">
                      {inbound.isActive ? 'Отключить' : 'Включить'}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Пользователи" description="Обычные пользователи видят только свои ключи; роль можно повысить до администратора.">
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Имя</th>
                <th>Роль</th>
                <th>Создан</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.email}</td>
                  <td>{user.name ?? '—'}</td>
                  <td>{user.role}</td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>
                    <form action={promoteUserAction}>
                      <input type="hidden" name="userId" value={user.id} />
                      <input type="hidden" name="role" value={user.role === 'ADMIN' ? 'USER' : 'ADMIN'} />
                      <button type="submit" className="secondary">
                        Сделать {user.role === 'ADMIN' ? 'пользователем' : 'администратором'}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Все ключи" description="Администратор видит все выпущенные ключи и может отзывать любой из них.">
        {keys.length === 0 ? (
          <EmptyState title="Ключей пока нет" description="После выпуска ключей пользователями они появятся в этой таблице." />
        ) : (
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Пользователь</th>
                  <th>Ключ</th>
                  <th>Inbound</th>
                  <th>Статус</th>
                  <th>Создан</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td>{key.user.email}</td>
                    <td>
                      <strong>{key.name}</strong>
                      <div className="muted">{key.clientEmail}</div>
                    </td>
                    <td>{key.inbound.name}</td>
                    <td>{key.status}</td>
                    <td>{formatDate(key.createdAt)}</td>
                    <td>
                      {key.status === 'ACTIVE' ? (
                        <form action={revokeKeyAction}>
                          <input type="hidden" name="keyId" value={key.id} />
                          <button type="submit" className="danger">
                            Отозвать
                          </button>
                        </form>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
