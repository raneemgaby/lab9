import { useState } from 'react';
import { login, register } from '../api/auth.js';
import { saveToken } from '../api/token.js';
import './AuthForm.css';

export default function AuthForm({ onLogin }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegistering) {
        await register(email, password);
      }
      const result = await login(email, password);
      saveToken(result.token);
      onLogin(result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setIsRegistering(!isRegistering);
    setError('');
    setPassword('');
  }

  return (
    <section className="auth-container">
      <h1>Reading List</h1>
      <h2>{isRegistering ? 'Register' : 'Login'}</h2>
      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={ isRegistering ? 'new-password' : 'current-password' } required />
        {error && <p role="alert" className="auth-error">{error}</p>}
        <button type="submit" disabled={loading}> {loading ? 'Please wait...' : isRegistering ? 'Register' : 'Login'} </button>
        <button type="button" onClick={switchMode} disabled={loading} > {isRegistering ? 'Already have an account? Login' : 'Create an account'} </button>
      </form>
    </section>
  );
}
