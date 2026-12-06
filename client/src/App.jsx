import { useEffect, useState } from 'react';
import ReadingList from './ReadingList.jsx';
import AuthForm from './components/AuthForm.jsx';
import { getMe } from './api/auth.js';
import { getToken, removeToken } from './api/token.js';
import { setUnauthorizedHandler } from './api/request.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  function handleLogout() {
    removeToken();
    setUser(null);
  }

  useEffect(() => {
    let active = true;
    setUnauthorizedHandler(handleLogout);

    async function checkSession() {
      if (!getToken()) {
        if (active) setLoading(false);
        return;
      }

      try {
        const currentUser = await getMe();
        if (active) {
          setUser(currentUser);
        }
      } catch {
        if (active) {
          handleLogout();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    checkSession();
    return () => { active = false; setUnauthorizedHandler(() => {}); };
  }, []);

  function handleLogin(currentUser) {
    setUser(currentUser);
  }

  if (loading) {
    return <p>Loading...</p>;
  }
  if (!user) {
    return <AuthForm onLogin={handleLogin} />;
  }

  return (
    <>
      <header className="auth-header">
        <div>
          <strong>{user.email}</strong>
          <span> ({user.role})</span>
        </div>

        <button onClick={handleLogout}> Logout </button>
      </header>
      <ReadingList user={user} />
    </>
  );
}
