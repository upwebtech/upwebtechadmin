'use client';

import React,{useCallback,useEffect,useState} from 'react';
import { CheckCircle2, Circle, Clock3, RefreshCw, AlertCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { supabase } from '@/lib/db/supabase';

type Task={id:string;project_id:string;title:string;description:string|null;priority:string;status:string;deadline:string|null;projects?:{name:string;project_code:string}|null};

const statuses=['TODO','IN_PROGRESS','BLOCKED','IN_REVIEW','CHANGES_REQUIRED','DONE'];

export default function WorkerWorkboardPage(){
  const {user}=useAuth();
  const [tasks,setTasks]=useState<Task[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const load=useCallback(async()=>{
    if(!supabase||!user){setLoading(false);return;}
    setLoading(true);setError('');
    const {data:worker,error:workerError}=await supabase.from('workers').select('id').eq('user_id',user.id).single();
    if(workerError||!worker){setError('Your worker profile is not linked to this login. Contact the admin.');setTasks([]);setLoading(false);return;}
    const {data,error:taskError}=await supabase.from('tasks').select('id,project_id,title,description,priority,status,deadline,projects(name,project_code)').eq('assigned_worker_id',worker.id).order('deadline',{ascending:true});
    if(taskError)setError(taskError.message);
    setTasks((data||[]) as unknown as Task[]);
    setLoading(false);
  },[user]);
  // Async Supabase loading updates state after the request resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{void load();},[load]);

  async function updateStatus(task:Task,status:string){
    if(!supabase)return;
    setBusy(task.id);setError('');setNotice('');
    const {error:updateError}=await supabase.rpc('worker_update_assigned_task_status',{p_task_id:task.id,p_new_status:status});
    if(updateError)setError(updateError.message);
    else{setNotice('Task progress updated.');await load();}
    setBusy('');
  }

  const active=tasks.filter(t=>t.status!=='DONE');
  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-400">Delivery workspace</p><h1 className="mt-1 text-2xl font-black text-white">My workboard</h1><p className="mt-1 text-sm text-slate-400">Update only the progress of tasks assigned to your worker account.</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200"><RefreshCw className="h-4 w-4"/> Refresh</button></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Assigned tasks</p><p className="mt-1 text-2xl font-black text-white">{tasks.length}</p></div><div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">In progress / open</p><p className="mt-1 text-2xl font-black text-cyan-300">{active.length}</p></div><div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-xs text-slate-400">Completed</p><p className="mt-1 text-2xl font-black text-emerald-300">{tasks.length-active.length}</p></div></div>
    {error&&<p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {notice&&<p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
    {loading?<p className="py-12 text-center text-slate-400">Loading your assigned tasks…</p>:tasks.length===0?<div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center"><Circle className="mx-auto h-8 w-8 text-slate-600"/><p className="mt-3 font-semibold text-white">No tasks assigned yet</p><p className="mt-1 text-sm text-slate-400">Your admin will add tasks to your workboard.</p></div>:
      <div className="grid gap-4 md:grid-cols-2">{tasks.map(task=><article key={task.id} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-mono text-cyan-400">{task.projects?.project_code||'Project'}</p><h2 className="mt-1 font-bold text-white">{task.title}</h2><p className="mt-1 text-xs text-slate-400">{task.projects?.name||'Assigned project'} · {task.priority}</p></div>{task.status==='DONE'?<CheckCircle2 className="h-5 w-5 text-emerald-400"/>:<Clock3 className="h-5 w-5 text-cyan-400"/>}</div>
        {task.description&&<p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">{task.description}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4"><p className="text-xs text-slate-400">Due: {task.deadline||'Not set'}</p><select disabled={busy===task.id} value={task.status} onChange={e=>void updateStatus(task,e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-cyan-300 disabled:opacity-50">{statuses.map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select></div>
      </article>)}</div>}
    <p className="flex items-start gap-2 text-xs text-slate-500"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0"/> Workers can change task status only. Project assignment, task content, deadlines, and financial records remain admin-controlled.</p>
  </div>;
}
