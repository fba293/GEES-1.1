import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.ts';
import { useGeesAuth } from '../../auth/GeesAuthProvider.tsx';
import { hasPermission } from '../../auth/gees-access.ts';

type Metrics = { universities:number; contacted:number; due:number; meetings:number; agreements:number; partners:number };
type Task = { id:string; title:string; status:string; priority:string; due_at:string|null; university_id:string|null };

const emptyMetrics:Metrics={universities:0,contacted:0,due:0,meetings:0,agreements:0,partners:0};
const cards=[
  {key:'universities',label:'Global universities',hint:'Directory records',icon:'public',tone:'blue'},
  {key:'contacted',label:'Universities contacted',hint:'At least one outreach',icon:'send',tone:'violet'},
  {key:'due',label:'Follow-ups due',hint:'Scheduled date reached',icon:'event_upcoming',tone:'amber'},
  {key:'meetings',label:'Meetings recorded',hint:'Meeting records',icon:'groups',tone:'cyan'},
  {key:'agreements',label:'Agreements signed',hint:'Signed status',icon:'handshake',tone:'emerald'},
  {key:'partners',label:'GEES partners',hint:'Active partner flag',icon:'verified',tone:'rose'},
] as const;

export const UniversityPartnershipDashboard:React.FC=()=>{
 const {access,loading:authLoading,configured}=useGeesAuth();
 const [metrics,setMetrics]=useState<Metrics>(emptyMetrics);
 const [tasks,setTasks]=useState<Task[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [lastUpdated,setLastUpdated]=useState<Date|null>(null);
 const permitted=access?.role==='ceo'||hasPermission(access,'partnerships.view');
 const load=useCallback(async()=>{
  if(!supabase||!permitted)return;
  setBusy(true);setError(null);
  try{
   const now=new Date().toISOString();
   const [universities,contacted,due,meetings,agreements,partners,taskRows]=await Promise.all([
    supabase.from('gees_universities').select('id',{count:'exact',head:true}),
    supabase.from('gees_university_outreach').select('university_id'),
    supabase.from('gees_university_outreach').select('id',{count:'exact',head:true}).not('next_follow_up_at','is',null).lte('next_follow_up_at',now),
    supabase.from('gees_university_meetings').select('id',{count:'exact',head:true}),
    supabase.from('gees_university_agreements').select('id',{count:'exact',head:true}).eq('status','signed'),
    supabase.from('gees_universities').select('id',{count:'exact',head:true}).eq('is_gees_partner',true),
    supabase.from('gees_partnership_tasks').select('id,title,status,priority,due_at,university_id').neq('status','completed').order('due_at',{ascending:true}).limit(6)
   ]);
   const firstError=[universities.error,contacted.error,due.error,meetings.error,agreements.error,partners.error,taskRows.error].find(Boolean);
   if(firstError)throw firstError;
   setMetrics({universities:universities.count??0,contacted:new Set((contacted.data??[]).map((x:any)=>x.university_id)).size,due:due.count??0,meetings:meetings.count??0,agreements:agreements.count??0,partners:partners.count??0});
   setTasks((taskRows.data??[]) as Task[]);setLastUpdated(new Date());
  }catch(e){setError(e instanceof Error?e.message:'Unable to load partnership metrics.');}
  finally{setBusy(false);}
 },[permitted]);
 useEffect(()=>{void load();},[load]);
 if(authLoading)return <div className="min-h-[60vh] grid place-items-center text-slate-500">Checking GEES access…</div>;
 if(!access||access.status!=='active'||!permitted)return <div className="max-w-3xl mx-auto px-5 py-16"><div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:bg-amber-950/20 dark:border-amber-900"><h1 className="text-2xl font-black text-slate-900 dark:text-white">Restricted management workspace</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">An active GEES account with partnerships.view permission is required. CEO access is recognised by the verified account role.</p></div></div>;
 return <div className="min-h-screen bg-slate-50 dark:bg-[#071326] py-8 sm:py-12">
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
   <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
    <div><div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.2em] text-blue-600 dark:text-blue-400"><span className="h-2 w-2 rounded-full bg-emerald-500"/> GEES executive intelligence</div><h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">University Partnerships</h1><p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">CEO overview of the global university directory, outreach pipeline, follow-ups, meetings and signed agreements.</p></div>
    <div className="flex flex-wrap items-center gap-2"><a href="/partnerships/universities" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"><span className="material-symbols-outlined text-base">account_balance</span>Manage universities</a><span className="rounded-full border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-500">{access.role.toUpperCase()} ACCESS</span><button onClick={()=>void load()} disabled={busy||!configured} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-600"><span className="material-symbols-outlined text-base">refresh</span>{busy?'Refreshing':'Refresh data'}</button></div>
   </div>
   {!configured&&<div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Supabase browser configuration is missing. Add the project URL and publishable key to the deployment environment before live metrics can load.</div>}
   {error&&<div className="mb-6 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200"><strong>Live data could not be loaded.</strong><p className="mt-1">{error}</p><p className="mt-1 text-xs">Confirm PR #1–#3 migrations are reviewed and applied in staging, and that this account has the required permission.</p></div>}
   <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
    {cards.map((card)=>{const value=metrics[card.key];const tones:Record<string,string>={blue:'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',violet:'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',amber:'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',cyan:'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',emerald:'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',rose:'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'};return <div key={card.key} className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-start justify-between gap-2"><span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-500">{card.label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[card.tone]}`}><span className="material-symbols-outlined">{card.icon}</span></span></div><div className="mt-3 text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white">{busy?'—':value.toLocaleString()}</div><p className="mt-1 text-[11px] sm:text-xs text-slate-500">{card.hint}</p></div>})}
   </div>
   <div className="grid lg:grid-cols-[1.35fr_.85fr] gap-5 mt-6">
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-black text-slate-900 dark:text-white">Partnership work queue</h2><p className="text-xs text-slate-500 mt-1">Open tasks ordered by due date</p></div><span className="material-symbols-outlined text-blue-500 text-2xl">task_alt</span></div>
    {tasks.length===0?<div className="mt-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-6 text-center"><span className="material-symbols-outlined text-3xl text-slate-400">inbox</span><p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">No open partnership tasks</p><p className="mt-1 text-xs text-slate-500">Tasks will appear here once entered in the partnership workspace.</p></div>:<div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">{tasks.map(task=><div key={task.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{task.title}</p><p className="mt-1 text-[11px] text-slate-500">{task.due_at?new Date(task.due_at).toLocaleString():'No due date'} · {task.status.replace('_',' ')}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${task.priority==='urgent'?'bg-rose-100 text-rose-700':task.priority==='high'?'bg-amber-100 text-amber-700':'bg-slate-100 text-slate-600'}`}>{task.priority}</span></div>)}</div>}</section>
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-black text-slate-900 dark:text-white">Executive controls</h2><p className="mt-1 text-xs text-slate-500">Authority remains tied to the verified GEES account role and database policies.</p><div className="mt-5 space-y-3">{[{icon:'shield_person',title:'CEO authority',body:'CEO role is recognised by the verified access profile.'},{icon:'admin_panel_settings',title:'Delegated operations',body:'COO and staff access depends on permissions explicitly granted.'},{icon:'lock',title:'Private partnership data',body:'Operational records require authenticated access and RLS policies.'},{icon:'history',title:'Source and audit history',body:'Workbook import and cell-level provenance are a later migration phase.'}].map(item=><div key={item.title} className="flex gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60"><span className="material-symbols-outlined text-blue-500">{item.icon}</span><div><p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{item.title}</p><p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.body}</p></div></div>)}</div></section>
   </div>
   <div className="mt-5 flex flex-wrap justify-between gap-2 text-[11px] text-slate-400"><span>{lastUpdated? `Last refreshed ${lastUpdated.toLocaleString()}`:'Metrics not yet refreshed'}</span><span>Live counts only · No demo KPI values</span></div>
  </div>
 </div>;
};
