import React,{useState} from 'react';
import {Link} from 'react-router-dom';
import {Mail,Lock,User,Loader2,ArrowLeft} from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {supabaseAuth} from '@/lib/supabaseAuth';
import {authRedirectUrl} from '@/lib/supabaseAuthRedirects';

export default function SupabaseClaimAccount(){
 const [email,setEmail]=useState('');const [username,setUsername]=useState('');const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');const [error,setError]=useState('');const [loading,setLoading]=useState(false);const [sent,setSent]=useState(false);
 const submit=async(e)=>{e.preventDefault();setError('');if(password!==confirm){setError('Passwords do not match.');return;}setLoading(true);try{const {error:claimError}=await supabaseAuth.claimExistingAccount({email,password,username,emailRedirectTo:authRedirectUrl('auth/callback')});if(claimError)throw claimError;setSent(true);}catch(err){setError(err.message||'Unable to start account claim.');}finally{setLoading(false);}};
 return <AuthLayout icon={Mail} title={sent?'Check your email':'Claim your existing Shokd account'} subtitle={sent?'Verify the same email address used by your original Shokd account.':'Use the exact email address from your original Shokd account. You will create a new password.'} footer={<Link to="/login" className="text-primary font-medium hover:underline"><ArrowLeft className="w-3 h-3 inline mr-1"/>Back to log in</Link>}>
 {sent?<div className="space-y-3 text-center text-sm"><p>If this address can be registered, Supabase has sent a confirmation link.</p><p className="text-xs text-muted-foreground">After email verification, the approved legacy-data import can link records by exact normalized email. No game data is changed by this step.</p></div>:<><div className="mb-4 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">Base44 passwords cannot be transferred. Email verification proves control of the original email address; your legacy collection is linked only during the separately approved data import.</div>{error&&<div role="alert" className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}<form onSubmit={submit} className="space-y-4">
 <div className="space-y-2"><Label htmlFor="claim-email">Original account email</Label><div className="relative"><Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="claim-email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="pl-10 h-12" required/></div></div>
 <div className="space-y-2"><Label htmlFor="claim-username">New public username</Label><div className="relative"><User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="claim-username" value={username} onChange={e=>setUsername(e.target.value)} className="pl-10 h-12" minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" required/></div></div>
 <div className="space-y-2"><Label htmlFor="claim-password">New password</Label><div className="relative"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/><Input id="claim-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="pl-10 h-12" minLength={8} required/></div></div>
 <div className="space-y-2"><Label htmlFor="claim-confirm">Confirm new password</Label><Input id="claim-confirm" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={8} required/></div>
 <Button type="submit" className="w-full h-12" disabled={loading}>{loading?<><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Sending verification...</>:'Create migrated-account login'}</Button>
 </form></>}
 </AuthLayout>;
}
