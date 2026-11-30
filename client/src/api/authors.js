import { request } from './request.js';

export async function fetchAuthors(signal) {
  const result = await request('/api/authors', { signal });
  return result.data;
}

export async function createAuthor(author) {
  const result = await request('/api/authors', { method: 'POST', body: JSON.stringify(author) });
  return result.data;
}

export async function deleteAuthor(id) {
  const result = await request(`/api/authors/${id}`, { method: 'DELETE' });
  return result.data;
}