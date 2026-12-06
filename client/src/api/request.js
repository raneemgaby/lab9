import { getToken } from './token.js';

const base = import.meta.env.VITE_API_URL;
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}
if (!base) {
  throw new Error('VITE_API_URL is not set');
}

export function isAbortError(err) {
  return err.name === 'AbortError';
}

export async function request(path, options = {}) {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  let res;
  try {
    res = await fetch(`${base}${path}`, { ...options, headers });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw new Error('Could not reach the server.');
  }

  if (res.status === 401 && token && token === getToken()) {
    onUnauthorized();
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const error = new Error( data?.error ?? `HTTP ${res.status}` );
    error.status = res.status;
    error.details = data?.details ?? {};
    throw error;
  }

  const data = res.status === 204 ? null : await res.json();
  return { data, total: Number(res.headers.get('X-Total-Count') || 0) };
}
