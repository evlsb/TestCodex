import { EmptyState, Card, Field } from '@/components/forms';
import { createKeyAction, revokeKeyAction } from '@/lib/actions';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/utils';

export default async function DashboardPage() {
  const user = await requireUser();

  const [inbounds, keys] = await Promise.all([
    prisma.inbound.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    prisma.apiKey.findMany({ where: { userId: user.id }, include: { inbound: true }, orderBy: { createdAt: 'desc' } }),
  ]);

  return (
    <div className="grid two">
      <Card title="Выпустить новый ключ" description="Ключ сразу создаётся через API 3x-ui и сохраняется в локальной базе данных.">
        <form action={createKeyAction} className="stack">
          <Field label="Название ключа" name="name" placeholder="Мой ноутбук" />
          <label className="field">
            <span>Inbound</span>
            <select name="inboundId" required>
              <option value="">Выберите inbound</option>
              {inbounds.map((inbound) => (
                <option key={inbound.id} value={inbound.id}>
                  {inbound.name} (panel #{inbound.panelId})
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={inbounds.length === 0}>
            Создать ключ
          </button>
          {inbounds.length === 0 ? (
            <p className="muted">Администратор ещё не добавил ни одного активного inbound.</p>
          ) : null}
        </form>
      </Card>

      <Card title="Ваши ключи" description="Здесь отображаются только ключи, принадлежащие текущему пользователю.">
        {keys.length === 0 ? (
          <EmptyState title="Пока нет ключей" description="После выпуска ключ появится здесь вместе со ссылкой подписки." />
        ) : (
          <div className="stack">
            {keys.map((key) => (
              <div key={key.id} className="card" style={{ padding: 18 }}>
                <div className="actionsRow" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <h3>{key.name}</h3>
                    <p className="muted">{key.inbound.name}</p>
                  </div>
                  <span className={key.status === 'ACTIVE' ? 'badge success' : 'badge danger'}>{key.status}</span>
                </div>
                <p className="muted">Создан: {formatDate(key.createdAt)}</p>
                <p className="muted">Идентификатор клиента: <span className="kbd">{key.clientId}</span></p>
                {key.subscriptionUrl ? (
                  <p>
                    <a href={key.subscriptionUrl} target="_blank" rel="noreferrer">
                      Subscription URL
                    </a>
                  </p>
                ) : null}
                {key.status === 'ACTIVE' ? (
                  <form action={revokeKeyAction}>
                    <input type="hidden" name="keyId" value={key.id} />
                    <button type="submit" className="danger">
                      Отозвать ключ
                    </button>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
