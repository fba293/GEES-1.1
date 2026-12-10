import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase.ts';
import { useGeesAuth } from '../../auth/GeesAuthProvider.tsx';
import { hasPermission } from '../../auth/gees-access.ts';

type University = { id:string; legal_name:string; display_name:string|null; country_code:string|null; country_name:string|null; website_url:string|null; global_directory_status:string; partnership_status:string; is_gees_partner:boolean; source_note:string|null };
type Contact = { id:string; university_id:string; full_name:string|null; job_title:string|null; region_or_territory:string|null; email:string|null; whatsapp_phone:string|null; general_email:string|null; is_primary:boolean; notes:string|null };
type Outreach = { id:string; university_id:string; contact_id:string|null; outreach_number:number; sent_at:string; channel:string; subject:string|null; summary:string|null; next_follow_up_at:string|null; outcome:string|null };
type Meeting = { id:string; university_id:string; contact_id:string|null; scheduled_at:string; meeting_type:string; location_or_link:string|null; agenda:string|null; minutes:string|null; outcome:string|null; next_action:string|null };
type Agreement = { id:string; university_id:string; agreement_type:string; status:string; requested_at:string|null; received_at:string|null; signed_at:string|null; effective_from:string|null; effective_to:string|null; document_storage_path:string|null; notes:string|null };
type Task = { id:string; university_id:string|null; title:string; description:string|null; assigned_to:string|null; due_at:string|null; status:string; priority:string };
type Tab = 'overview'|'contacts'|'outreach'|'meetings'|'agreements'|'tasks';
const inputClass='w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-blue-900/40';
const labelClass='mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300';
const statusOptions=['not_contacted','researching','contacted','in_discussion','meeting_scheduled','agreement_review','partner','declined','inactive'];
const pretty=(value:string)=>value.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const dateValue=(value:string|null)=>value?new Date(value).toLocaleString():'—';

export const UniversityManagementView:React.FC=()=>{
 const {access,loading:authLoading}=useGeesAuth();
 const canView=access?.role==='ceo'||hasPermission(access,'partnerships.view');
 const canManage=access?.role==='ceo'||hasPermission(access,'partnerships.manage');
 const [universities,setUniversities]=useState<University[]>([]);
 const [selectedId,setSelectedId]=useState('');
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [outreach,setOutreach]=useState<Outreach[]>([]);
 const [meetings,setMeetings]=useState<Meeting[]>([]);
 const [agreements,setAgreements]=useState<Agreement[]>([]);
 const [tasks,setTasks]=useState<Task[]>([]);
 const [tab,setTab]=useState<Tab>('overview');
 const [search,setSearch]=useState('');
 const [countryFilter,setCountryFilter]=useState('all');
 const [statusFilter,setStatusFilter]=useState('all');
 const [showForm,setShowForm]=useState(false);
 const [formType,setFormType]=useState<'university'|'contact'|'outreach'|'meeting'|'agreement'|'task'>('university');
 const [editingId,setEditingId]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [form,setForm]=useState<Record<string,string>>({});
 const selected=universities.find(u=>u.id===selectedId)||null;

 const loadUniversities=useCallback(async()=>{
  if(!supabase||!canView)return;
  const {data,error}=await supabase.from('gees_universities').select('*').order('legal_name');
  if(error)throw error;
  const rows=(data??[]) as University[];
  setUniversities(rows);
  setSelectedId(current=>rows.some(u=>u.id===current)?current:(rows[0]?.id??''));
 },[canView]);
 const loadDetails=useCallback(async(id:string)=>{
  if(!supabase||!id)return;
  const [c,o,m,a,t]=await Promise.all([
   supabase.from('gees_university_contacts').select('*').eq('university_id',id).order('is_primary',{ascending:false}),
   supabase.from('gees_university_outreach').select('*').eq('university_id',id).order('outreach_number'),
   supabase.from('gees_university_meetings').select('*').eq('university_id',id).order('scheduled_at',{ascending:false}),
   supabase.from('gees_university_agreements').select('*').eq('university_id',id).order('created_at',{ascending:false}),
   supabase.from('gees_partnership_tasks').select('*').eq('university_id',id).order('due_at',{ascending:true})
  ]);
  const failed=[c.error,o.error,m.error,a.error,t.error].find(Boolean);if(failed)throw failed;
  setContacts((c.data??[]) as Contact[]);setOutreach((o.data??[]) as Outreach[]);setMeetings((m.data??[]) as Meeting[]);setAgreements((a.data??[]) as Agreement[]);setTasks((t.data??[]) as Task[]);
 },[]);
 const refresh=useCallback(async()=>{
  setBusy(true);setError(null);
  try{await loadUniversities();}catch(e){setError(e instanceof Error?e.message:'Unable to load university records.');}
  finally{setBusy(false);}
 },[loadUniversities]);
 useEffect(()=>{void refresh();},[refresh]);
 useEffect(()=>{if(selectedId){void loadDetails(selectedId).catch(e=>setError(e instanceof Error?e.message:'Unable to load university history.'));}},[selectedId,loadDetails]);
 const countries=useMemo(()=>Array.from(new Set(universities.map(u=>u.country_name).filter((v):v is string=>Boolean(v)))).sort(),[universities]);
 const filtered=useMemo(()=>universities.filter(u=>{
  const q=search.trim().toLowerCase();
  return (!q||[u.legal_name,u.display_name,u.country_name,u.country_code].some(v=>v?.toLowerCase().includes(q)))&&(countryFilter==='all'||u.country_name===countryFilter)&&(statusFilter==='all'||u.partnership_status===statusFilter);
 }),[universities,search,countryFilter,statusFilter]);
 const openForm=(type:typeof formType,row?:Record<string,unknown>)=>{
  setFormType(type);setEditingId(typeof row?.id==='string'?row.id:null);
  const base:Record<string,string>={};
  if(type==='university')Object.assign(base,{legal_name:'',display_name:'',country_name:'',country_code:'',website_url:'',global_directory_status:'unverified',partnership_status:'not_contacted',is_gees_partner:'false',source_note:''});
  if(type==='contact')Object.assign(base,{full_name:'',job_title:'',region_or_territory:'',email:'',whatsapp_phone:'',general_email:'',is_primary:'false',notes:''});
  if(type==='outreach')Object.assign(base,{outreach_number:String(Math.min(8,(outreach.at(-1)?.outreach_number??0)+1)),sent_at:new Date().toISOString().slice(0,16),channel:'email',subject:'',summary:'',next_follow_up_at:'',outcome:'',contact_id:''});
  if(type==='meeting')Object.assign(base,{scheduled_at:new Date().toISOString().slice(0,16),meeting_type:'introductory',location_or_link:'',agenda:'',minutes:'',outcome:'',next_action:'',contact_id:''});
  if(type==='agreement')Object.assign(base,{agreement_type:'agency',status:'not_started',requested_at:'',received_at:'',signed_at:'',effective_from:'',effective_to:'',document_storage_path:'',notes:''});
  if(type==='task')Object.assign(base,{title:'',description:'',assigned_to:'',due_at:'',status:'open',priority:'normal'});
  Object.entries(row??{}).forEach(([k,v])=>{if(v!==null&&v!==undefined)base[k]=typeof v==='boolean'?String(v):String(v);});
  setForm(base);setShowForm(true);setError(null);setNotice(null);
 };
 const save=async()=>{
  if(!supabase||!canManage)return;
  setBusy(true);setError(null);setNotice(null);
  try{
   let table:'gees_universities'|'gees_university_contacts'|'gees_university_outreach'|'gees_university_meetings'|'gees_university_agreements'|'gees_partnership_tasks'='gees_universities';let payload:Record<string,unknown>={...form};
   if(formType==='university'){payload={...payload,is_gees_partner:form.is_gees_partner==='true',country_code:form.country_code.toUpperCase()||null,updated_at:new Date().toISOString(),updated_by:access?.userId};}
   if(formType==='contact'){table='gees_university_contacts';payload={...payload,university_id:selectedId,is_primary:form.is_primary==='true',created_by:access?.userId,updated_by:access?.userId,updated_at:new Date().toISOString()};}
   if(formType==='outreach'){table='gees_university_outreach';payload={...payload,university_id:selectedId,outreach_number:Number(form.outreach_number),sent_at:new Date(form.sent_at).toISOString(),next_follow_up_at:form.next_follow_up_at?new Date(form.next_follow_up_at).toISOString():null,contact_id:form.contact_id||null,recorded_by:access?.userId};delete payload.updated_at;delete payload.updated_by;}
   if(formType==='meeting'){table='gees_university_meetings';payload={...payload,university_id:selectedId,scheduled_at:new Date(form.scheduled_at).toISOString(),contact_id:form.contact_id||null,recorded_by:access?.userId};delete payload.updated_at;delete payload.updated_by;}
   if(formType==='agreement'){table='gees_university_agreements';payload={...payload,university_id:selectedId,created_by:access?.userId,updated_by:access?.userId,updated_at:new Date().toISOString()};}
   if(formType==='task'){table='gees_partnership_tasks';payload={...payload,university_id:selectedId,assigned_to:form.assigned_to||null,due_at:form.due_at?new Date(form.due_at).toISOString():null,created_by:access?.userId,updated_at:new Date().toISOString()};delete payload.updated_by;}
   for(const key of ['created_at','id'])delete payload[key];
   if(formType==='agreement'){for(const key of ['requested_at','received_at','signed_at','effective_from','effective_to'])payload[key]=form[key]||null;}
   if(formType==='university'){for(const key of ['display_name','country_name','website_url','source_note'])payload[key]=form[key]||null;}\n   const result=editingId?await supabase.from(table).update(payload).eq('id',editingId):await supabase.from(table).insert(payload).select('id').single();
   if(result.error)throw result.error;
   setShowForm(false);setNotice(editingId?'Record updated successfully.':'Record added successfully.');
   if(formType==='university'){await loadUniversities();if(!editingId&&result.data?.id)setSelectedId(result.data.id);}
   else await loadDetails(selectedId);
  }catch(e){setError(e instanceof Error?e.message:'Unable to save this record.');}
  finally{setBusy(false);}
 };
 const changeStatus=async(status:string)=>{
  if(!supabase||!selected||!canManage)return;
  setBusy(true);setError(null);
  const {error}=await supabase.from('gees_universities').update({partnership_status:status,updated_at:new Date().toISOString(),updated_by:access?.userId}).eq('id',selected.id);
  if(error)setError(error.message);else{setUniversities(rows=>rows.map(u=>u.id===selected.id?{...u,partnership_status:status}:u));setNotice('Partnership status updated.');}
  setBusy(false);
 };
 const removeOutreach=async(id:string)=>{
  if(!supabase||!canManage||!window.confirm('Delete this outreach entry?'))return;
  const {error}=await supabase.from('gees_university_outreach').delete().eq('id',id);
  if(error)setError(error.message);else await loadDetails(selectedId);
 };
 if(authLoading)return <div className="grid min-h-[50vh] place-items-center text-slate-500">Checking GEES access…</div>;
 if(!access||access.status!=='active'||!canView)return <div className="mx-auto max-w-3xl px-5 py-16"><div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/20"><h1 className="text-2xl font-black">Restricted partnership records</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">An active account with partnerships.view permission is required.</p></div></div>;
 if(!supabase)return <div className="mx-auto max-w-3xl px-5 py-16 text-sm text-amber-700">Supabase is not configured. Live university records are unavailable until the public project URL and publishable key are configured.</div>;
 const tabs:Tab[]=['overview','contacts','outreach','meetings','agreements','tasks'];
 const countByTab:Record<Tab,number>={overview:0,contacts:contacts.length,outreach:outreach.length,meetings:meetings.length,agreements:agreements.length,tasks:tasks.length};
 const rowsForTab:Record<Exclude<Tab,'overview'>,Array<Record<string,unknown>>>={contacts:contacts as unknown as Array<Record<string,unknown>>,outreach:outreach as unknown as Array<Record<string,unknown>>,meetings:meetings as unknown as Array<Record<string,unknown>>,agreements:agreements as unknown as Array<Record<string,unknown>>,tasks:tasks as unknown as Array<Record<string,unknown>>};
 const titleFor=(type:typeof formType)=>({university:'University profile',contact:'Regional PIC / contact',outreach:'Outreach attempt',meeting:'University meeting',agreement:'Partnership agreement',task:'Internal task'}[type]);
 const field=(key:string,title:string,type='text',options?:string[])=><label key={key} className="block"><span className={labelClass}>{title}</span>{options?<select className={inputClass} value={form[key]??''} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))}>{options.map(v=><option key={v} value={v}>{pretty(v)}</option>)}</select>:<input className={inputClass} type={type} value={form[key]??''} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))}/>}</label>;
 const area=(key:string,title:string)=><label key={key} className="block md:col-span-2"><span className={labelClass}>{title}</span><textarea rows={3} className={inputClass} value={form[key]??''} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))}/></label>;
 const sectionHeading=(heading:string,sub:string,action?:()=>void,actionLabel='Add record')=><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-black text-slate-900 dark:text-white">{heading}</h3><p className="mt-1 text-xs text-slate-500">{sub}</p></div>{canManage&&action&&<button onClick={action} className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500">＋ {actionLabel}</button>}</div>;
 return <div className="min-h-screen bg-slate-50 py-7 dark:bg-[#071326]">
  <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
   <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
    <div><div className="text-[10px] font-black uppercase tracking-[.22em] text-blue-600 dark:text-blue-400">GEES · Partnership intelligence</div><h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">University Management</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Manage every institution, regional PIC, eight-step outreach sequence, meeting and agreement in one university record.</p></div>
    <div className="flex flex-wrap gap-2"><a href="/partnerships" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">← Executive dashboard</a>{canManage&&<button onClick={()=>openForm('university')} className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-blue-600/20">＋ Add university</button>}<button onClick={()=>void refresh()} disabled={busy} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">{busy?'Refreshing…':'↻ Refresh'}</button></div>
   </div>
   <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
    {[{label:'Institutions',value:universities.length,icon:'public',tone:'from-blue-600 to-cyan-500'},{label:'Contacted',value:universities.filter(u=>u.partnership_status!=='not_contacted').length,icon:'send',tone:'from-violet-600 to-fuchsia-500'},{label:'Active partners',value:universities.filter(u=>u.is_gees_partner).length,icon:'verified',tone:'from-emerald-600 to-teal-500'},{label:'Follow-ups logged',value:universities.reduce((n,u)=>n+ (u.id===selectedId?outreach.length:0),0),icon:'event_repeat',tone:'from-amber-500 to-orange-500'}].map(k=><div key={k.label} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className={`h-1 bg-gradient-to-r ${k.tone}`}/><div className="flex items-center justify-between p-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{k.label}</p><p className="mt-1 text-2xl font-black text-slate-950 dark:text-white">{k.value.toLocaleString()}</p></div><span className="material-symbols-outlined text-2xl text-slate-400">{k.icon}</span></div></div>)}
   </div>
   {error&&<div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</div>}{notice&&<div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</div>}
   <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
    <aside className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
     <div className="border-b border-slate-100 p-4 dark:border-slate-800"><div className="flex items-center justify-between"><h2 className="font-black text-slate-900 dark:text-white">University directory</h2><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-black text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">{filtered.length} records</span></div><input className={`mt-3 ${inputClass}`} placeholder="Search name or country…" value={search} onChange={e=>setSearch(e.target.value)}/><div className="mt-2 grid grid-cols-2 gap-2"><select className={inputClass} value={countryFilter} onChange={e=>setCountryFilter(e.target.value)}><option value="all">All countries</option>{countries.map(c=><option key={c}>{c}</option>)}</select><select className={inputClass} value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All statuses</option>{statusOptions.map(s=><option key={s} value={s}>{pretty(s)}</option>)}</select></div></div>
     <div className="max-h-[760px] overflow-y-auto p-2">{filtered.map(u=><button key={u.id} onClick={()=>{setSelectedId(u.id);setTab('overview');setError(null);setNotice(null);}} className={`mb-1 w-full rounded-2xl p-3 text-left transition ${selectedId===u.id?'bg-blue-50 ring-1 ring-blue-200 dark:bg-blue-950/40 dark:ring-blue-900':'hover:bg-slate-50 dark:hover:bg-slate-800'}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{u.display_name||u.legal_name}</p><p className="mt-1 truncate text-[11px] text-slate-500">{u.country_name||u.country_code||'Country not set'}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-black uppercase ${u.is_gees_partner?'bg-emerald-100 text-emerald-700':'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>{u.is_gees_partner?'Partner':pretty(u.partnership_status)}</span></div></button>)}{filtered.length===0&&<p className="p-6 text-center text-xs text-slate-500">No universities match your filters.</p>}</div>
    </aside>
    <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
     {!selected?<div className="grid min-h-[380px] place-items-center text-center"><div><span className="material-symbols-outlined text-5xl text-slate-300">account_balance</span><p className="mt-3 font-bold text-slate-700 dark:text-slate-200">Select a university to view its record</p><p className="mt-1 text-xs text-slate-500">Or add a new institution to begin.</p></div></div>:<>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">{selected.country_code||'Global'}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">{pretty(selected.global_directory_status)}</span></div><h2 className="mt-2 break-words text-2xl font-black text-slate-950 dark:text-white">{selected.display_name||selected.legal_name}</h2><p className="mt-1 text-xs text-slate-500">{selected.legal_name}</p>{selected.website_url&&<a className="mt-2 inline-block text-xs font-bold text-blue-600 hover:underline" href={selected.website_url} target="_blank" rel="noreferrer">{selected.website_url}</a>}</div>{canManage&&<button onClick={()=>openForm('university',selected as unknown as Record<string,unknown>)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Edit profile</button>}</div>
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60"><label className="text-[10px] font-black uppercase tracking-wider text-slate-500">Partnership stage</label><select disabled={!canManage||busy} className="min-w-[190px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-950" value={selected.partnership_status} onChange={e=>void changeStatus(e.target.value)}>{statusOptions.map(s=><option key={s} value={s}>{pretty(s)}</option>)}</select><span className="ml-auto text-[10px] font-bold text-slate-500">{outreach.length}/8 outreach attempts</span></div>
      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-100 pb-2 dark:border-slate-800">{tabs.map(t=><button key={t} onClick={()=>setTab(t)} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold ${tab===t?'bg-blue-600 text-white':'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{pretty(t)}{t!=='overview'&&<span className="ml-1 opacity-70">({countByTab[t]})</span>}</button>)}</div>
      <div className="pt-5">
       {tab==='overview'&&<div className="grid gap-4 md:grid-cols-2"><div className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Partnership snapshot</p><p className="mt-2 text-sm font-bold">{pretty(selected.partnership_status)}</p><p className="mt-1 text-xs text-slate-500">{selected.is_gees_partner?'Confirmed GEES partner':'Not currently marked as a GEES partner'}</p></div><div className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Primary university contact</p><p className="mt-2 text-sm font-bold">{contacts.find(c=>c.is_primary)?.full_name||'No primary PIC saved'}</p><p className="mt-1 text-xs text-slate-500">{contacts.find(c=>c.is_primary)?.email||contacts[0]?.general_email||'Add a PIC or general email'}</p></div><div className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Outreach progress</p><div className="mt-3 flex gap-1.5">{Array.from({length:8},(_,i)=><span key={i} className={`h-2 flex-1 rounded-full ${outreach.some(o=>o.outreach_number===i+1)?'bg-blue-600':'bg-slate-100 dark:bg-slate-700'}`}/>)}</div><p className="mt-2 text-xs text-slate-500">{outreach.length} of 8 attempts recorded</p></div><div className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Agreement status</p><p className="mt-2 text-sm font-bold">{agreements.length?pretty(agreements[0].status):'No agreement record'}</p><p className="mt-1 text-xs text-slate-500">{meetings.length} meetings · {tasks.filter(t=>t.status!=='completed').length} open tasks</p></div>{selected.source_note&&<div className="rounded-2xl border border-slate-100 p-4 md:col-span-2 dark:border-slate-800"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Source / internal notes</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{selected.source_note}</p></div>}</div>}
       {tab!=='overview'&&<>{sectionHeading(`${pretty(tab)} history`,`University-specific ${tab} and activity records.`,()=>openForm(({contacts:'contact',outreach:'outreach',meetings:'meeting',agreements:'agreement',tasks:'task'} as const)[tab]),`Add ${tab==='contacts'?'contact':tab==='outreach'?'attempt':tab==='meetings'?'meeting':tab==='agreements'?'agreement':'task'}`)}<div className="space-y-3">{rowsForTab[tab].map(row=><div key={String(row.id)} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-sm font-extrabold text-slate-900 dark:text-white">{String(row.full_name||row.title||row.subject||row.meeting_type||row.agreement_type||(`Outreach attempt ${row.outreach_number}`)||'Record')}</p><p className="mt-1 text-xs text-slate-500">{String(row.email||row.region_or_territory||row.channel||row.status||row.priority||'')}</p></div>{canManage&&<div className="flex items-center gap-3"><button onClick={()=>openForm(({contacts:'contact',outreach:'outreach',meetings:'meeting',agreements:'agreement',tasks:'task'} as const)[tab],row)} className="text-[10px] font-bold text-blue-600">Edit</button>{tab==='outreach'&&<button onClick={()=>void removeOutreach(String(row.id))} className="text-[10px] font-bold text-rose-600">Delete</button>}</div>}</div><div className="mt-3 grid gap-2 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-2">{Object.entries(row).filter(([k,v])=>!['id','university_id','contact_id','recorded_by','created_by','updated_by','created_at','updated_at','full_name','title','subject','meeting_type','agreement_type'].includes(k)&&v!==null&&v!==''&&typeof v!=='object').slice(0,8).map(([k,v])=><p key={k}><span className="font-bold text-slate-400">{pretty(k)}:</span> {typeof v==='boolean'?(v?'Yes':'No'):String(v)}</p>)}</div></div>)}{rowsForTab[tab].length===0&&<div className="rounded-2xl bg-slate-50 p-8 text-center text-xs text-slate-500 dark:bg-slate-800/50">No {tab} recorded for this university yet.</div>}</div></>}
      </div>
     </>}
    </section>
   </div>
  </div>
  {showForm&&<div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:p-7"><div className="mb-5 flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-wider text-blue-600">GEES partnership record</p><h2 className="mt-1 text-xl font-black text-slate-950 dark:text-white">{editingId?'Edit':'Add'} {titleFor(formType)}</h2></div><button onClick={()=>setShowForm(false)} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm dark:bg-slate-800">✕</button></div><div className="grid gap-4 md:grid-cols-2">
   {formType==='university'&&<>{field('legal_name','Legal university name')}{field('display_name','Display name')}{field('country_name','Country')}{field('country_code','Country code (ISO-2)')}{field('website_url','Website URL','url')}{field('global_directory_status','Directory verification','text',['unverified','verified','inactive'])}{field('partnership_status','Partnership stage','text',statusOptions)}{field('is_gees_partner','GEES partner flag','text',['false','true'])}{area('source_note','Source / notes')}</>}
   {formType==='contact'&&<>{field('full_name','PIC full name')}{field('job_title','Job title')}{field('region_or_territory','Region / territory handled')}{field('email','PIC email','email')}{field('general_email','University general email','email')}{field('whatsapp_phone','WhatsApp / phone')}{field('is_primary','Primary contact','text',['false','true'])}{area('notes','Contact notes')}</>}
   {formType==='outreach'&&<>{field('outreach_number','Attempt number','number')}{field('sent_at','Sent date & time','datetime-local')}{field('channel','Channel','text',['email','whatsapp','phone','linkedin','other'])}{field('contact_id','PIC contact','text',['',...contacts.map(c=>c.id)])}{field('subject','Email subject')}{field('next_follow_up_at','Next follow-up date','datetime-local')}{area('summary','Message summary')}{area('outcome','Response / outcome')}</>}
   {formType==='meeting'&&<>{field('scheduled_at','Meeting date & time','datetime-local')}{field('meeting_type','Meeting type','text',['introductory','follow_up','negotiation','training','review','other'])}{field('contact_id','PIC contact','text',['',...contacts.map(c=>c.id)])}{field('location_or_link','Location / meeting link')}{area('agenda','Agenda')}{area('minutes','Minutes / discussion notes')}{area('outcome','Meeting outcome')}{area('next_action','Agreed next action')}</>}
   {formType==='agreement'&&<>{field('agreement_type','Agreement type','text',['agency','recruitment','memorandum_of_understanding','other'])}{field('status','Agreement status','text',['not_started','requested','received','under_review','signed','expired','rejected'])}{field('requested_at','Requested date','date')}{field('received_at','Received date','date')}{field('signed_at','Signed date','date')}{field('effective_from','Effective from','date')}{field('effective_to','Effective to','date')}{field('document_storage_path','Private document storage path')}{area('notes','Agreement notes')}</>}
   {formType==='task'&&<>{field('title','Task title')}{field('priority','Priority','text',['low','normal','high','urgent'])}{field('status','Task status','text',['open','in_progress','blocked','completed','cancelled'])}{field('assigned_to','Assignee user UUID')}{field('due_at','Due date & time','datetime-local')}{area('description','Task description')}</>}
  </div><div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"><button onClick={()=>setShowForm(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold dark:border-slate-700">Cancel</button><button onClick={()=>void save()} disabled={busy||!canManage} className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">{busy?'Saving…':'Save record'}</button></div></div></div>}
 </div>;
};
