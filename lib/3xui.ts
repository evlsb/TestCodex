import { randomUUID } from 'crypto';

const baseUrl = process.env.THREEXUI_BASE_URL;
const username = process.env.THREEXUI_USERNAME;
const password = process.env.THREEXUI_PASSWORD;

export type PanelInbound = {
  id: number;
  remark?: string;
  enable?: boolean;
  up?: number;
  down?: number;
  total?: number;
};

type PanelClientPayload = {
  id: string;
  email: string;
  enable: boolean;
  flow: string;
  limitIp: number;
  totalGB: number;
  expiryTime: number;
  subId: string;
  tgId: string;
  reset: number;
  comment: string;
};

function assertConfig() {
  if (!baseUrl || !username || !password) {
    throw new Error('3x-ui environment variables are not configured');
  }
}

async function loginAndGetCookie() {
  assertConfig();

  const response = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`3x-ui login failed with status ${response.status}`);
  }

  const cookie = response.headers.get('set-cookie');
  if (!cookie) {
    throw new Error('3x-ui login did not return a session cookie');
  }

  return cookie;
}

async function panelRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const cookie = await loginAndGetCookie();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      cookie,
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`3x-ui request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function create3xUiClient(inboundId: number, email: string, keyName: string) {
  const clientId = randomUUID();
  const client: PanelClientPayload = {
    id: clientId,
    email,
    enable: true,
    flow: '',
    limitIp: 0,
    totalGB: 0,
    expiryTime: 0,
    subId: randomUUID().replace(/-/g, '').slice(0, 16),
    tgId: '',
    reset: 0,
    comment: keyName,
  };

  const payload = {
    id: inboundId,
    settings: JSON.stringify({ clients: [client] }),
  };

  const result = await panelRequest<{ success: boolean; msg?: string; obj?: unknown }>(
    '/panel/api/inbounds/addClient',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );

  if (!result.success) {
    throw new Error(result.msg ?? '3x-ui rejected client creation');
  }

  return {
    clientId,
    panelResponse: result,
    subscriptionUrl: `${baseUrl}/sub/${client.subId}`,
  };
}

export async function delete3xUiClient(inboundId: number, clientId: string) {
  const result = await panelRequest<{ success: boolean; msg?: string }>(
    `/panel/api/inbounds/${inboundId}/delClient/${clientId}`,
    { method: 'POST' },
  );

  if (!result.success) {
    throw new Error(result.msg ?? '3x-ui rejected client deletion');
  }
}

export async function list3xUiInbounds() {
  return panelRequest<{ success: boolean; obj?: PanelInbound[] }>(
    '/panel/api/inbounds/list',
    { method: 'GET' },
  );
}
