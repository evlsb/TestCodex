export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

export function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function buildClientEmail(email: string, keyName: string) {
  const safeEmail = email.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
  const safeName = keyName.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
  return `${safeEmail}-${safeName}`.slice(0, 48);
}
