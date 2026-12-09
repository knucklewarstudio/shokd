import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, Mail, Lock, Loader2 } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import GoogleIcon from '@/components/GoogleIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabaseAuth } from '@/lib/supabaseAuth';
import { authRedirectUrl } from '@/lib/supabaseAuthRedirects';
import { safeReturnTo } from '@/lib/authReturnTo';

export default function SupabaseLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLinkLoading, setMagicLinkLoading] = useState(false);
  const returnTo = safeReturnTo();

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const { error: signInError } = await supabaseAuth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      window.location.assign(returnTo);
    } catch (err) {
      setError(err.message || 'Unable to sign in. Check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const sendMagicLink = async () => {
    setError('');
    setNotice('');
    setMagicLinkLoading(true);
    try {
      const redirectTo = authRedirectUrl('auth/callback', returnTo);
      const { error: linkError } = await supabaseAuth.requestMagicLink(email, redirectTo);
      if (linkError) throw linkError;
      setNotice('If an account exists for that email, a sign-in link is on its way. Check your inbox.');
    } catch (err) {
      setError(err.message || 'Unable to send a sign-in link. Please try again.');
    } finally {
      setMagicLinkLoading(false);
    }
  };

  const google = async () => {
    setError('');
    setNotice('');
    try {
      const { error: oauthError } = await supabaseAuth.signInWithGoogle(authRedirectUrl('auth/callback', returnTo));
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err.message || 'Unable to continue with Google.');
    }
  };

  return <AuthLayout icon={LogIn} title="Welcome back" subtitle="Log in to your Shokd account" footer={<><Link to="/register" className="text-primary font-medium hover:underline">Create an account</Link><span className="mx-2 text-muted-foreground">·</span><Link to="/claim-account" className="text-primary font-medium hover:underline">Existing player? Claim account</Link></>}>
    <Button variant="outline" className="w-full h-12 mb-6" onClick={google}><GoogleIcon className="w-5 h-5 mr-2" />Continue with Google</Button>
    <div className="relative mb-6"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div><div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-3 text-muted-foreground">or</span></div></div>
    {error && <div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
    {notice && <div role="status" className="mb-4 p-3 rounded-lg bg-primary/10 text-sm">{notice}</div>}
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="email">Email</Label><div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input id="email" type="email" autoComplete="email" value={email} onChange={e=>{setEmail(e.target.value);setNotice('');}} className="pl-10 h-12" required /></div></div>
      <div className="space-y-2"><div className="flex justify-between"><Label htmlFor="password">Password</Label><Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link></div><div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input id="password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="pl-10 h-12" required /></div></div>
      <Button type="submit" className="w-full h-12" disabled={loading || magicLinkLoading}>{loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Logging in...</> : 'Log in'}</Button>
      <Button type="button" variant="outline" className="w-full h-12" disabled={loading || magicLinkLoading || !email.trim()} onClick={sendMagicLink}>{magicLinkLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending link...</> : <><Mail className="w-4 h-4 mr-2" />Email me a sign-in link</>}</Button>
    </form>
  </AuthLayout>;
}
