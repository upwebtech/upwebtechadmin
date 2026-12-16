'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { supabase } from '@/lib/db/supabase';

const serviceTypes = ['Website Development', 'Mobile App Development', 'YouTube Thumbnail', 'YouTube Banner', 'Video Editing', 'Graphic Design', 'Other'];

export default function ClientRequestPage() {
  const { user } = useAuth();
  const [service, setService] = useState(serviceTypes[0]);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [deadline, setDeadline] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) { setError('Please sign in again.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const { data: client, error: clientError } = await supabase
        .from('clients').select('id').eq('user_id', user.id).single();
      if (clientError || !client) throw new Error('Your client profile is not linked yet. Please contact UP Web Tech support.');
      const code = `UPWT-${Date.now().toString(36).toUpperCase()}`;
      const { error: insertError } = await supabase.from('projects').insert({
        project_code: code,
        client_id: client.id,
        name: title.trim(),
        description: `Service: ${service}\n\n${details.trim()}`,
        status: 'LEAD',
        priority: 'MEDIUM',
        deadline: deadline || null,
        estimated_budget: 0,
        final_price: 0,
      });
      if (insertError) throw insertError;
      setMessage('Your request has been submitted. The UP Web Tech admin team will review it and update your workspace.');
      setTitle(''); setDetails(''); setDeadline('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit request.');
    } finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-3xl space-y-6">
    <Link href="/client/dashboard" className="inline-flex items-center gap-2 text-sm text-cyan-400 hover:text-cyan-300"><ArrowLeft className="h-4 w-4"/> Back to dashboard</Link>
    <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
      <div className="mb-7">
        <span className="text-xs font-bold uppercase tracking-[.2em] text-cyan-400">Start something new</span>
        <h1 className="mt-2 text-3xl font-black text-white">Request a project</h1>
        <p className="mt-2 text-sm text-slate-400">Tell us what you need. Our team will review your brief before work begins.</p>
      </div>
      <form onSubmit={submit} className="space-y-5">
        <label className="block space-y-2"><span className="text-sm font-semibold text-slate-200">What service do you need?</span>
          <select value={service} onChange={e=>setService(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500">{serviceTypes.map(s=><option key={s}>{s}</option>)}</select>
        </label>
        <label className="block space-y-2"><span className="text-sm font-semibold text-slate-200">Project title</span>
          <input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Business website redesign" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"/>
        </label>
        <label className="block space-y-2"><span className="text-sm font-semibold text-slate-200">Project details</span>
          <textarea required minLength={10} maxLength={5000} rows={6} value={details} onChange={e=>setDetails(e.target.value)} placeholder="Describe your goals, features, style references, content, and any important requirements..." className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"/>
        </label>
        <label className="block space-y-2"><span className="text-sm font-semibold text-slate-200">Preferred deadline <span className="font-normal text-slate-500">(optional)</span></span>
          <input type="date" min={new Date().toISOString().slice(0,10)} value={deadline} onChange={e=>setDeadline(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"/>
        </label>
        {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
        <div className="flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4 text-emerald-400"/> No payment is collected at this stage.</p>
          <button disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-cyan-500 disabled:opacity-50"><Send className="h-4 w-4"/>{busy?'Submitting…':'Submit request'}</button>
        </div>
      </form>
    </section>
  </main>;
}
