import type { UserProfile } from '../types/cybershield';

// Session token kept strictly in React/JS memory (never localStorage or sessionStorage)
let memoryToken: string | null = null;

export function setSessionToken(token: string | null) {
  memoryToken = token;
}

export function getSessionToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function authenticateDemoRole(userId?: string): Promise<{ token: string; user: UserProfile }> {
  const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/session', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
  setSessionToken(data.token);
  return data;
}

export function formatInrCompact(amountInr: number): string {
  if (amountInr >= 10000000) {
    return `₹${(amountInr / 10000000).toFixed(2)} Cr`;
  }
  if (amountInr >= 100000) {
    return `₹${(amountInr / 100000).toFixed(2)} L`;
  }
  return `₹${amountInr.toLocaleString('en-IN')}`;
}

export function formatTimestampShort(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}
