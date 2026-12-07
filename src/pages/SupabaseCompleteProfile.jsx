import React,{useState} from 'react';
import {useNavigate,useSearchParams} from 'react-router-dom';
import {resolveAuthReturnTo} from '@/lib/supabaseAuthRedirects';
import {User,Loader2,CheckCircle2} from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import supabase from '@/api/supabaseClient';
import {supabaseAuth,validateUsername} from '@/lib/supabaseAuth';

export default function SupabaseCompleteProfile(){
 const [username,setUsername]=useState('');const [error,setError]=useState('');const [loading,setLoading]=useState(false);const navigate=useNavigate();const [params]=useSearchParams();
 const submit=async(event)=>{event.preventDefault();setError('');setLoading(true);try{
   const safeUsername=validateUsername(username);
   const {data:{user},error:userError}=await supabaseAuth.getUser();if(userError)throw userError;if(!user)throw new Error('Your session expired. Sign in again.');
   const {error:updateError}=await supabase.from('profiles').update({username:safeUsername}).eq('id',user.id);
   if(updateError)throw updateError;
   const {error:metadataError}=await supabase.auth.updateUser({data:{username:safeUsername}});if(metadataError)throw metadataError;
   navigate(resolveAuthReturnTo(params.get('returnTo'),import.meta.env.BASE_URL||'/'),{replace:true});
 }catch(err){setError(err.message||'Unable to save your username.');}finally{setLoading(false);}};
 return <AuthLayout icon={CheckCircle2} title="Choose your Shokd username" subtitle="One last step before entering Shokd. Your username is public; your email remains private.">
 {error&&<div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
 <form onSubmit={submit} className="space-y-4"><div className="space-y-2"><Label htmlFor="username">Username</Label><div className="relative"><User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="username" value={username} onChange={e=>setUsername(e.target.value)} className="pl-10 h-12" minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" autoComplete="nickname" placeholder="3–20 letters, numbers, or underscores" required/></div></div><Button type="submit" className="w-full h-12" disabled={loading}>{loading?<><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Saving...</>:'Continue to Shokd'}</Button></form>
 </AuthLayout>;
}
