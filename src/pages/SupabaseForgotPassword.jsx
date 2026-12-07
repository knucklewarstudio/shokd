import React,{useState} from 'react';
import {Link} from 'react-router-dom';
import {Mail,ArrowLeft,Loader2} from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {supabaseAuth} from '@/lib/supabaseAuth';
import {authRedirectUrl} from '@/lib/supabaseAuthRedirects';

export default function SupabaseForgotPassword(){
 const [email,setEmail]=useState('');const [sent,setSent]=useState(false);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 const submit=async(e)=>{e.preventDefault();setError('');setLoading(true);try{const {error:requestError}=await supabaseAuth.requestPasswordReset(email,authRedirectUrl('auth/callback?flow=recovery'));if(requestError)throw requestError;setSent(true);}catch(err){setError(err.message||'Unable to send the reset link.');}finally{setLoading(false);}};
 return <AuthLayout icon={Mail} title="Reset password" subtitle="We’ll send a secure password reset link" footer={<Link to="/login" className="text-primary font-medium hover:underline"><ArrowLeft className="w-3 h-3 inline mr-1"/>Back to log in</Link>}>
 {sent?<p className="text-sm text-center">If an account exists for that email, a reset link has been sent. Check your inbox and spam folder.</p>:<form onSubmit={submit} className="space-y-4">{error&&<div role="alert" className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}<div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></div><Button type="submit" className="w-full h-12" disabled={loading}>{loading?<><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Sending...</>:'Send reset link'}</Button></form>}
 </AuthLayout>;
}
