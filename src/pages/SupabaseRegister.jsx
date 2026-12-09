import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, Mail, Lock, User, Loader2 } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import GoogleIcon from '@/components/GoogleIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabaseAuth } from '@/lib/supabaseAuth';
import { authRedirectUrl } from '@/lib/supabaseAuthRedirects';

export default function SupabaseRegister() {
  const [username,setUsername]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const [sent,setSent]=useState(false);
  const [resending,setResending]=useState(false);

  const submit=async(event)=>{
    event.preventDefault();setError('');
    if(password!==confirm){setError('Passwords do not match.');return;}
    setLoading(true);
    try{
      const {data,error:signupError}=await supabaseAuth.signUp({email,password,username,emailRedirectTo:authRedirectUrl('auth/callback?flow=signup')});
      if(signupError) throw signupError;
      setSent(true);
      if(data?.session) window.location.assign(import.meta.env.BASE_URL || '/');
    }catch(err){setError(err.message||'Unable to create your account.');}
    finally{setLoading(false);}
  };
  const resend=async()=>{setError('');setResending(true);try{const {error:resendError}=await supabaseAuth.resendSignupConfirmation(email,authRedirectUrl('auth/callback'));if(resendError)throw resendError;}catch(err){setError(err.message||'Unable to resend confirmation email.');}finally{setResending(false);}};
  const google=async()=>{setError('');try{const {error:oauthError}=await supabaseAuth.signInWithGoogle(authRedirectUrl('auth/callback'));if(oauthError)throw oauthError;}catch(err){setError(err.message||'Unable to continue with Google.');}};
  return <AuthLayout icon={sent?Mail:UserPlus} title={sent?'Verify your email':'Create your account'} subtitle={sent?'We sent a confirmation link. Open it to activate your Shokd login.':'Choose your public username and account credentials.'} footer={<><span>Already registered? </span><Link to="/login" className="text-primary font-medium hover:underline">Log in</Link></>}>
    {sent ? <div className="text-center text-sm text-foreground space-y-3"><p>Check your inbox for a confirmation link. The link returns you to Shokd to finish signing in.</p><p className="text-xs text-muted-foreground">Check your spam folder if it does not arrive.</p>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<Button variant="outline" className="w-full" onClick={resend} disabled={resending}>{resending?<><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Resending...</>:'Resend confirmation email'}</Button></div> : <>
      <Button variant="outline" className="w-full h-12 mb-6" onClick={google}><GoogleIcon className="w-5 h-5 mr-2"/>Continue with Google</Button>
      {error&&<div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="username">Username</Label><div className="relative"><User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="username" value={username} onChange={e=>setUsername(e.target.value)} className="pl-10 h-12" minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" autoComplete="nickname" placeholder="3–20 letters, numbers, or underscores" required/></div></div>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="pl-10 h-12" required/></div></div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label><div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="pl-10 h-12" minLength={8} required/></div></div>
        <div className="space-y-2"><Label htmlFor="confirm">Confirm password</Label><div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="pl-10 h-12" minLength={8} required/></div></div>
        <Button type="submit" className="w-full h-12" disabled={loading}>{loading?<><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Creating account...</>:'Create account'}</Button>
      </form>
    </>}
  </AuthLayout>;
}
