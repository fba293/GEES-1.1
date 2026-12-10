import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.ts';
import type { GeesAccess, GeesRole } from './gees-access.ts';
interface GeesAuthContextValue {
  session: Session | null; user: User | null; access: GeesAccess | null; loading: boolean; configured: boolean; error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUpStudent: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>; refreshAccess: () => Promise<void>;
}
const GeesAuthContext = createContext<GeesAuthContextValue | undefined>(undefined);
function parseAccess(payload: unknown, userId: string): GeesAccess | null {
  if (!payload || typeof payload !== 'object') return null;
  const row = payload as Record<string, unknown>;
  const roles: GeesRole[] = ['ceo','coo','staff','student','agent','university_rep'];
  if (!roles.includes(row.role as GeesRole) || (row.status !== 'active' && row.status !== 'suspended') || !Array.isArray(row.permissions)) return null;
  return { userId, role: row.role as GeesRole, status: row.status, permissions: row.permissions.filter((v): v is GeesAccess['permissions'][number] => typeof v === 'string') };
}
export const GeesAuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [session,setSession]=useState<Session|null>(null); const [access,setAccess]=useState<GeesAccess|null>(null);
  const [loading,setLoading]=useState(true); const [error,setError]=useState<string|null>(null);
  const resolveAccess=useCallback(async (userId:string) => {
    if(!supabase){setAccess(null);return;}
    const {data,error:rpcError}=await supabase.rpc('get_my_gees_access');
    if(rpcError){setAccess(null);setError('Your account is authenticated, but GEES access has not been provisioned. Contact an administrator.');return;}
    const parsed=parseAccess(data,userId); setAccess(parsed);
    setError(parsed?null:'Your account does not have an active GEES access profile. Contact an administrator.');
  },[]);
  const refreshAccess=useCallback(async()=>{
    if(!supabase)return; const {data}=await supabase.auth.getSession(); setSession(data.session);
    if(data.session?.user)await resolveAccess(data.session.user.id);else setAccess(null);
  },[resolveAccess]);
  useEffect(()=>{
    if(!supabase){setLoading(false);return;} let mounted=true;
    void supabase.auth.getSession().then(async({data})=>{if(!mounted)return;setSession(data.session);if(data.session?.user)await resolveAccess(data.session.user.id);if(mounted)setLoading(false);});
    const {data:listener}=supabase.auth.onAuthStateChange((_event,next)=>{
      setSession(next); if(!next?.user){setAccess(null);setError(null);setLoading(false);return;}
      queueMicrotask(()=>{if(mounted)void resolveAccess(next.user.id);});
    });
    return()=>{mounted=false;listener.subscription.unsubscribe();};
  },[resolveAccess]);
  const signIn=useCallback(async(email:string,password:string)=>{
    if(!supabase)throw new Error('Supabase is not configured.');setError(null);
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;
  },[]);
  const signUpStudent=useCallback(async(email:string,password:string,fullName:string)=>{
    if(!supabase)throw new Error('Supabase is not configured.');setError(null);
    const {error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:fullName.trim(),requested_account_type:'student'}}});if(error)throw error;
  },[]);
  const signOut=useCallback(async()=>{
    if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)throw error;setSession(null);setAccess(null);setError(null);
  },[]);
  const value=useMemo<GeesAuthContextValue>(()=>({session,user:session?.user??null,access,loading,configured:isSupabaseConfigured(),error,signIn,signUpStudent,signOut,refreshAccess}),[session,access,loading,error,signIn,signUpStudent,signOut,refreshAccess]);
  return <GeesAuthContext.Provider value={value}>{children}</GeesAuthContext.Provider>;
};
export function useGeesAuth():GeesAuthContextValue { const value=useContext(GeesAuthContext);if(!value)throw new Error('useGeesAuth must be used inside GeesAuthProvider.');return value; }
