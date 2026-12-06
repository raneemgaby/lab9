
import { request } from './request.js';

export async function register(email, password) {
  const { data } = await request('/api/auth/register', {
    method: 'POST', body: JSON.stringify({ email, password }) });
  return data;
}

export async function login(email, password) {
  const { data } = await request('/api/auth/login', {
    method: 'POST', body: JSON.stringify({ email, password }) });
  return data;
}

export async function getMe() {
  const { data } = await request('/api/me');
  return data;
}
