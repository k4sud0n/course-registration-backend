import type { AuthUser } from '../types';

function base64UrlEncode(input: ArrayBuffer | string): string {
  const bytes = typeof input === 'string'
    ? new TextEncoder().encode(input)
    : new Uint8Array(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function base64UrlDecode(input: string): Uint8Array {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - input.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmac(secret: string, value: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  return crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
}

export async function hashPassword(password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return `sha256:${Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export async function verifyPassword(password: string, expectedHash: string): Promise<boolean> {
  return await hashPassword(password) === expectedHash;
}

export async function signToken(user: AuthUser, secret: string, expiresInSeconds = 60 * 60 * 4): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({ ...user, iat: now, exp: now + expiresInSeconds }));
  const data = `${header}.${payload}`;
  const signature = base64UrlEncode(await hmac(secret, data));
  return `${data}.${signature}`;
}

export async function verifyToken(token: string, secret: string): Promise<AuthUser | null> {
  const [header, payload, signature] = token.split('.');
  if (!header || !payload || !signature) return null;

  const data = `${header}.${payload}`;
  const expected = base64UrlEncode(await hmac(secret, data));
  if (expected !== signature) return null;

  const decoded = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload))) as AuthUser & { exp: number };
  if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
  return { sub: decoded.sub, role: decoded.role };
}
