import { request } from './request.js';
export { isAbortError } from './request.js';

export function fetchBooks(filters = {}, signal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if ( value !== undefined && value !== null && String(value).trim() !== '' ) {
      params.set(key, value);
    }
  }
  const query = params.toString();
  return request( `/api/books${query ? `?${query}` : ''}`, { signal } );
}

export async function fetchStats(signal) {
  const result = await request('/api/stats', { signal });
  return result.data;
}

export async function createBook(book) {
  const result = await request('/api/books', { method: 'POST', body: JSON.stringify(book) });
  return result.data;
}

export async function replaceBook(id, book) {
  const result = await request(`/api/books/${id}`, { method: 'PUT', body: JSON.stringify(book) });
  return result.data;
}

export async function patchBook(id, changes) {
  const result = await request(`/api/books/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  return result.data;
}

export async function deleteBook(id) {
  const result = await request(`/api/books/${id}`, { method: 'DELETE' });
  return result.data;
}