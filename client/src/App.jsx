import { useEffect, useState } from 'react';
import { api } from './api.js';
import AuthForm from './AuthForm.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    api('me').then(d => setUser(d.user)).catch(() => {}).finally(() => setLoading(false));
  }, []);
  const logout = () => api('logout', null, 'POST').then(() => setUser(null)).catch(e => setError(e.message));

  return (
    <main className="min-h-screen grid place-items-center bg-teal-950 p-4">
      <section className="w-full max-w-sm rounded-2xl bg-white p-8 text-slate-900">
        {loading ? <p>Checking your session…</p> : user ? (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
            <p className="text-slate-600 break-all">Signed in as {user.email}</p>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <button onClick={logout} className="w-full rounded-lg bg-teal-800 py-2.5 font-semibold text-white">Log out</button>
          </div>
        ) : <AuthForm onSuccess={setUser} />}
      </section>
    </main>
  );
}
