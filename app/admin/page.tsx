import { KeyStatus } from '@prisma/client';
import { Card, EmptyState, Field, TextArea } from '@/components/forms';
import { createInboundAction, promoteUserAction, revokeKeyAction, toggleInboundAction } from '@/lib/actions';
import { requireAdmin } from '@/lib/auth';
import { list3xUiInbounds, type PanelInbound } from '@/lib/3xui';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/utils';

export default async function AdminPage() {
  await requireAdmin();

  const [users, inbounds, keys] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.inbound.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.apiKey.findMany({ include: { user: true, inbound: true }, orderBy: { createdAt: 'desc' } }),
  ]);

  let panelInbounds: PanelInbound[] = [];
  let panelInboundsError: string | null = null;

  try {
    const response = await list3xUiInbounds();
    if (!response.success) {
      panelInboundsError = 'Панель 3x-ui вернула ошибку при загрузке списка inbound\'ов.';
    } else {
      panelInbounds = (response.obj ?? []) as PanelInbound[];
    }
  } catch (error) {
    panelInboundsError = error instanceof Error ? error.message : 'Не удалось подключиться к 3x-ui.';
  }

  const localInboundByPanelId = new Map(inbounds.map((inbound) => [inbound.panelId, inbound]));
  const activeKeys = keys.filter((key) => key.status === KeyStatus.ACTIVE);

  const userInboundMap = new Map<string, Set<string>>();
  for (const key of activeKeys) {
    const current = userInboundMap.get(key.userId) ?? new Set<string>();
    current.add(key.inbound.name);
    userInboundMap.set(key.userId, current);
  }

  const inboundUsersMap = new Map<number, Array<{ id: string; email: string; keyName: string; keyId: string }>>();
  for (const key of activeKeys) {
    const current = inboundUsersMap.get(key.inbound.panelId) ?? [];
    if (!current.some((item) => item.id === key.user.id && item.keyId === key.id)) {
      current.push({
        id: key.user.id,
        email: key.user.email,
        keyName: key.name,
        keyId: key.id,
      });
    }
    inboundUsersMap.set(key.inbound.panelId, current);
  }

  return (
    <div className="stack">
      <section className="pageHeader">
        <div>
          <h1>Административная панель</h1>
          <p>Управляйте пользователями, inbound&apos;ами и выпущенными ключами.</p>
        </div>
      </section>

      <Card
        title="Все inbound'ы из 3x-ui"
        description="Здесь отображается полный список inbound'ов из панели 3x-ui и пользователи, у которых есть активные ключи внутри каждого inbound."
      >
        {panelInboundsError ? (
          <EmptyState
            title="Не удалось загрузить inbound'ы из панели"
            description={`Проверьте THREEXUI_* переменные окружения и доступность панели. Детали: ${panelInboundsError}`}
          />
        ) : panelInbounds.length === 0 ? (
          <EmptyState title="В панели пока нет inbound'ов" description="Создайте inbound в 3x-ui, и он появится в этом разделе." />
        ) : (
          <div className="stack">
            {panelInbounds.map((panelInbound) => {
              const localInbound = localInboundByPanelId.get(panelInbound.id);
              const usersInInbound = inboundUsersMap.get(panelInbound.id) ?? [];

              return (
                <div key={panelInbound.id} className="card" style={{ padding: 18 }}>
                  <div className="actionsRow" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <h3>{panelInbound.remark || `Inbound #${panelInbound.id}`}</h3>
                      <p className="muted">panel #{panelInbound.id}</p>
                    </div>
                    <div className="actionsRow">
                      <span className={panelInbound.enable === false ? 'badge danger' : 'badge success'}>
                        {panelInbound.enable === false ? 'Выключен в панели' : 'Активен в панели'}
                      </span>
                      <span className={localInbound ? 'badge success' : 'badge'}>
                        {localInbound ? `Добавлен в приложение: ${localInbound.name}` : 'Не добавлен в приложение'}
                      </span>
                    </div>
                  </div>

                  <p className="muted">
                    Пользователей в inbound: <strong>{usersInInbound.length}</strong>
                  </p>

                  {usersInInbound.length === 0 ? (
                    <p className="muted">Среди активных ключей приложения пользователей в этом inbound пока нет.</p>
                  ) : (
                    <div className="tableWrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Пользователь</th>
                            <th>Ключ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {usersInInbound.map((item) => (
                            <tr key={item.keyId}>
                              <td>{item.email}</td>
                              <td>{item.keyName}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid two">
        <Card title="Добавить inbound" description="Укажите локальное имя и ID inbound из панели 3x-ui.">
          <form action={createInboundAction} className="stack">
            <Field label="Название" name="name" placeholder="Основной VLESS inbound" />
            <Field label="Panel ID" name="panelId" type="number" placeholder="1" />
            <TextArea label="Описание" name="description" placeholder="Для пользователей из Европы" />
            <button type="submit">Сохранить inbound</button>
          </form>
        </Card>

        <Card title="Inbound'ы в приложении" description="Отключённый inbound скрывается из кабинета пользователя, но записи в БД сохраняются.">
          {inbounds.length === 0 ? (
            <EmptyState title="Список пуст" description="Добавьте первый inbound, чтобы пользователи могли выпускать ключи." />
          ) : (
            <div className="stack">
              {inbounds.map((inbound) => {
                const usersInInbound = inboundUsersMap.get(inbound.panelId) ?? [];

                return (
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
                    <p className="muted">Пользователей с активными ключами: {usersInInbound.length}</p>
                    <form action={toggleInboundAction}>
                      <input type="hidden" name="inboundId" value={inbound.id} />
                      <button type="submit" className="secondary">
                        {inbound.isActive ? 'Отключить' : 'Включить'}
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Card title="Пользователи" description="Обычные пользователи видят только свои ключи; здесь также видно, в каких inbound'ах у них есть активные ключи.">
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Имя</th>
                <th>Роль</th>
                <th>Inbound'ы</th>
                <th>Создан</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const userInbounds = Array.from(userInboundMap.get(user.id) ?? []);

                return (
                  <tr key={user.id}>
                    <td>{user.email}</td>
                    <td>{user.name ?? '—'}</td>
                    <td>{user.role}</td>
                    <td>{userInbounds.length > 0 ? userInbounds.join(', ') : '—'}</td>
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
                );
              })}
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
