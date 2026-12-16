'use client';

import React, { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';

export default function LoginPage() {
  const { loginWithPassword, user, isLoading, authError } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      const destination = user.role === 'CLIENT' ? '/client/dashboard' : user.role === 'WORKER' ? '/worker/dashboard' : '/admin/dashboard';
      router.replace(destination);
    }
  }, [isLoading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await loginWithPassword(email, password);
      const requested = new URLSearchParams(window.location.search).get('next');
      const allowed = profile.role === 'CLIENT' ? requested?.startsWith('/client/') : profile.role === 'WORKER' ? requested?.startsWith('/worker/') : requested?.startsWith('/admin/');
      const destination = allowed && requested ? requested : profile.role === 'CLIENT' ? '/client/dashboard' : profile.role === 'WORKER' ? '/worker/dashboard' : '/admin/dashboard';
      router.replace(destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl">
        <Link href="/" className="text-sm font-semibold text-cyan-400">← UP Web Tech</Link>
        <div className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Secure workspace</p>
          <h1 className="mt-2 text-3xl font-bold">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-400">Sign in with the account provided by your UP Web Tech administrator.</p>
        </div>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-300">Email address</label>
            <input id="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 outline-none transition focus:border-cyan-500" placeholder="you@example.com" />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-300">Password</label>
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 outline-none transition focus:border-cyan-500" placeholder="Your password" />
          </div>
          {(error || authError) && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error || authError}</p>}
          <button type="submit" disabled={submitting} className="w-full rounded-xl bg-cyan-600 px-4 py-3 font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Signing in…' : 'Sign in securely'}</button>
        </form>
        <p className="mt-6 text-xs leading-5 text-slate-500">New accounts are provisioned by the administrator. Public self-registration and payment transfers are currently disabled.</p>
      </div>
    </main>
  );
}
