import React, { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login: React.FC = () => {
  const { signIn, error, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError('');
    try {
      await signIn(email, password);
      navigate('/', { replace: true });
    } catch (signInError) {
      setFormError(signInError instanceof Error ? signInError.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-5 rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Staff sign in</h1>
          <p className="mt-1 text-sm text-gray-600">Sign in with your CakeFlow staff account.</p>
        </div>
        <label className="block text-sm font-medium text-gray-700">
          Email
          <input required type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Password
          <input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2" />
        </label>
        {(formError || error) && <p role="alert" className="text-sm text-red-700">{formError || error}</p>}
        <button disabled={submitting || loading} className="w-full rounded-md bg-coral-500 px-4 py-2 font-medium text-white hover:bg-coral-600 disabled:opacity-60">
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </main>
  );
};

export default Login;
