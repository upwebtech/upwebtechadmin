'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { UserRoundCheck, RefreshCw, UserPlus } from 'lucide-react';
import { supabase } from '@/lib/db/supabase';

type Project = { id:string; project_code:string; name:string; status:string; assigned_worker_id:string|null; deadline:string|null };
type Worker = { id:string; employee_code:string; designation:string; skills:string[]; status:string; user_id:string|null; users?:{full_name:string}|null };

export default function AdminAssignmentsPage() {
  const [projects,setProjects]=useState<Project[]>([]);
  const [workers,setWorkers]=useState<Worker[]>([]);
  const [selected,setSelected]=useState<Record<string,string>>({});
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [loading,setLoading]=useState(true);

  const load=useCallback(async()=>{
    if(!supabase){setError('Supabase is not configured.');setLoading(false);return;}
    setLoading(true);setError('');
    const [p,w]=await Promise.all([
      supabase.from('projects').select('id,project_code,name,status,assigned_worker_id,deadline').not('status','in','(LEAD,CANCELLED,COMPLETED)').order('created_at',{ascending:false}),
      supabase.from('workers').select('id,employee_code,designation,skills,status,user_id').eq('status','ACTIVE').order('employee_code')
    ]);
    if(p.error||w.error)setError(p.error?.message||w.error?.message||'Unable to load assignments.');
    setProjects((p.data||[]) as Project[]);setWorkers((w.data||[]) as Worker[]);
    setLoading(false);
  },[]);
  // Async Supabase loading updates state after the request resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{void load();},[load]);

  async function assign(project:Project){
    const workerId=selected[project.id]||project.assigned_worker_id;
    if(!supabase||!workerId)return;
    setBusy(project.id);setError('');setNotice('');
    const {error:updateError}=await supabase.from('projects').update({assigned_worker_id:workerId}).eq('id',project.id);
    if(updateError){setError(updateError.message);setBusy('');return;}
    // Keep project membership aligned with the single-worker assignment model;
    // stale memberships would otherwise preserve former workers' project access.
    const {error:removeError}=await supabase.from('project_members').delete().eq('project_id',project.id);
    if(removeError){setError('Project assignment saved, but old membership cleanup failed: '+removeError.message);setBusy('');await load();return;}
    const {error:memberError}=await supabase.from('project_members').insert({project_id:project.id,worker_id:workerId,role:'Assigned specialist'});
    if(memberError){setError('Project assigned, but team membership could not be saved: '+memberError.message);}
    else setNotice('Worker assignment saved.');
    setBusy('');await load();
  }

  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-400">Admin operations</p><h1 className="mt-1 text-2xl font-black text-white">Worker assignments</h1><p className="mt-1 text-sm text-slate-400">Assign active team members to approved projects.</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200"><RefreshCw className="h-4 w-4"/> Refresh</button></div>
    {error&&<p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {notice&&<p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
    {loading?<p className="py-12 text-center text-slate-400">Loading projects and team…</p>:projects.length===0?<div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-sm text-slate-400">No projects are ready for assignment. Approve a client request first.</div>:
      <div className="grid gap-4 md:grid-cols-2">{projects.map(project=><article key={project.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs text-cyan-400">{project.project_code}</p><h2 className="mt-1 font-bold text-white">{project.name}</h2><p className="mt-1 text-xs text-slate-400">{project.status} · Deadline {project.deadline||'Not set'}</p></div><UserRoundCheck className="h-5 w-5 text-cyan-400"/></div>
        <label className="block space-y-2"><span className="text-xs font-semibold text-slate-300">Choose active worker</span><select value={selected[project.id]??project.assigned_worker_id??''} onChange={e=>setSelected(s=>({...s,[project.id]:e.target.value}))} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white"><option value="">Select a worker</option>{workers.map(w=><option key={w.id} value={w.id}>{w.employee_code} — {w.designation}{w.skills?.length?' · '+w.skills.join(', '):''}</option>)}</select></label>
        <button disabled={busy===project.id||!(selected[project.id]||project.assigned_worker_id)||workers.length===0} onClick={()=>void assign(project)} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"><UserPlus className="h-4 w-4"/>{busy===project.id?'Saving…':'Save assignment'}</button>
      </article>)}</div>}
  </div>;
}
