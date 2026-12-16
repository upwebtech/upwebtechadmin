'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/lib/db/supabase';

type RequestRow = { id:string; project_code:string; name:string; description:string|null; deadline:string|null; created_at:string; status:string; client_id:string };

export default function AdminRequestsPage() {
  const [rows,setRows] = useState<RequestRow[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [busyId,setBusyId] = useState('');
  const load = useCallback(async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return; }
    setLoading(true); setError('');
    const {data,error:queryError} = await supabase.from('projects').select('id,project_code,name,description,deadline,created_at,status,client_id').eq('status','LEAD').order('created_at',{ascending:false});
    if (queryError) setError(queryError.message);
    setRows((data||[]) as RequestRow[]);
    setLoading(false);
  },[]);
  // Async Supabase loading updates state after the request resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{void load();},[load]);

  async function decide(id:string, status:'PLANNING'|'CANCELLED') {
    if (!supabase) return;
    setBusyId(id); setError('');
    const {error:updateError} = await supabase.from('projects').update({status}).eq('id',id).eq('status','LEAD');
    if (updateError) setError(updateError.message);
    else await load();
    setBusyId('');
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-400">Admin workspace</p><h1 className="mt-1 text-2xl font-black text-white">Incoming work requests</h1><p className="mt-1 text-sm text-slate-400">Review client briefs before creating a delivery plan or assigning a worker.</p></div>
      <button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:border-cyan-500"><RefreshCw className="h-4 w-4"/> Refresh</button>
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {loading ? <p className="py-12 text-center text-sm text-slate-400">Loading requests…</p> : rows.length===0 ? <div className="rounded-2xl border border-slate-800 bg-slate-900 p-12 text-center"><ClipboardList className="mx-auto h-10 w-10 text-slate-600"/><h2 className="mt-4 font-bold text-white">No pending requests</h2><p className="mt-1 text-sm text-slate-400">New client submissions will appear here.</p></div> :
      <div className="grid gap-4">{rows.map(row=><article key={row.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs text-cyan-400">{row.project_code}</p><h2 className="mt-1 text-lg font-bold text-white">{row.name}</h2><p className="mt-1 text-xs text-slate-500">Submitted {new Date(row.created_at).toLocaleString()} · Client record {row.client_id.slice(0,8)}…</p></div><span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">Needs review</span></div>
        <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">{row.description||'No description provided.'}</p>
        {row.deadline && <p className="mt-3 text-xs text-slate-400">Preferred deadline: {row.deadline}</p>}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          <button disabled={busyId===row.id} onClick={()=>void decide(row.id,'PLANNING')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"><CheckCircle2 className="h-4 w-4"/> Approve for planning</button>
          <button disabled={busyId===row.id} onClick={()=>void decide(row.id,'CANCELLED')} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:border-red-500 hover:text-red-300 disabled:opacity-50"><XCircle className="h-4 w-4"/> Decline request</button>
        </div>
      </article>)}</div>}
  </div>;
}
