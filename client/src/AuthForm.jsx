import { useState } from 'react';
import { api } from './api.js';

const empty = { name: '', email: '', password: '', confirm: '' };
const labels = { name: 'Name', email: 'Email', password: 'Password', confirm: 'Confirm password' };

export default function AuthForm({ onSuccess }) {
  const [isRegister, setRegister] = useState(false);
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const fields = isRegister ? ['name', 'email', 'password', 'confirm'] : ['email', 'password'];

  function validate() {
    const e = {};
    if (isRegister && values.name.trim().length < 2) e.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) e.email = 'Enter a valid email';
    if (!values.password) e.password = 'Enter your password';
    else if (isRegister && values.password.length < 8) e.password = 'Use at least 8 characters';
    if (isRegister && values.confirm !== values.password) e.confirm = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(ev) {
    ev.preventDefault();
    setServerError('');
    if (!validate()) return;
    setBusy(true);
    try {
      const { user } = await api(isRegister ? 'register' : 'login', values);
      onSuccess(user);
    } catch (err) { setServerError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h1 className="text-2xl font-bold">{isRegister ? 'Create your account' : 'Log in'}</h1>
      {fields.map(f => (
        <label key={f} className="block text-sm font-medium">
          {labels[f]}
          <input
            type={f === 'password' || f === 'confirm' ? 'password' : f === 'email' ? 'email' : 'text'}
            autoComplete={f === 'password' ? (isRegister ? 'new-password' : 'current-password') : f === 'confirm' ? 'new-password' : f}
            value={values[f]} aria-invalid={!!errors[f]}
            onChange={e => setValues({ ...values, [f]: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base focus:outline-2 focus:outline-teal-700 aria-invalid:border-red-600"
          />
          {errors[f] && <span className="text-red-700">{errors[f]}</span>}
        </label>
      ))}
      {serverError && <p role="alert" className="text-sm text-red-700">{serverError}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-teal-800 py-2.5 font-semibold text-white disabled:opacity-60">
        {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
      </button>
      <button type="button" className="w-full text-sm text-teal-800 underline"
        onClick={() => { setRegister(!isRegister); setValues(empty); setErrors({}); setServerError(''); }}>
        {isRegister ? 'I already have an account' : 'Create a new account'}
      </button>
    </form>
  );
}
