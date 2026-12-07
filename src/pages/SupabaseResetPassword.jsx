import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Lock,Loader2,AlertTriangle} from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {supabaseAuth} from '@/lib/supabaseAuth';

export default function SupabaseResetPassword(){
 const [ready,setReady]=useState(false);const [newPassword,setNewPassword]=useState('');const [confirm,setConfirm]=useState('');const [error,setError]=useState('');const [loading,setLoading]=useState(false);const [saved,setSaved]=useState(false);
 useEffect(()=>{let active=true;supabaseAuth.getSession().then(({data,error:sessionError})=>{if(!active)return;if(sessionError)setError(sessionError.message);else if(!data.session)setError('This reset link is invalid or expired. Request a new one.');setReady(true);}).catch(e=>{if(active){setError(e.message||'Unable to validate reset link.');setReady(true);}});return()=>{active=false;};},[]);
 const submit=async(e)=>{e.preventDefault();setError('');if(newPassword!==confirm){setError('Passwords do not match.');return;}setLoading(true);try{const {error:updateError}=await supabaseAuth.updatePassword(newPassword);if(updateError)throw updateError;setSaved(true);await supabaseAuth.signOut();}catch(err){setError(err.message||'Unable to update password.');}finally{setLoading(false);}};
 return <AuthLayout icon={saved?Lock:AlertTriangle} title={saved?'Password updated':'Choose a new password'} subtitle={saved?'Your password has been changed. Sign in with your new password.':'Use the secure link from your email to set a new password.'} footer={<Link to="/login" className="text-primary font-medium hover:underline">Back to log in</Link>}>
 {!ready?<Loader2 className="mx-auto animate-spin"/>:saved?<p className="text-sm text-center">Your password was updated successfully.</p>:<form onSubmit={submit} className="space-y-4">{error&&<div role="alert" className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}<div className="space-y-2"><Label htmlFor="password">New password</Label><Input id="password" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></div><div className="space-y-2"><Label htmlFor="confirm">Confirm password</Label><Input id="confirm" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={e=>setConfirm(e.target.value)} required/></div><Button type="submit" className="w-full h-12" disabled={loading||Boolean(error)}>{loading?<><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Updating...</>:'Update password'}</Button></form>}
 </AuthLayout>;
}
