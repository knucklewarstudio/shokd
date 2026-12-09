import React,{useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {CheckCircle2,Loader2,ShieldAlert} from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import {supabaseAuth} from '@/lib/supabaseAuth';
import {resolveAuthReturnTo} from '@/lib/supabaseAuthRedirects';

export default function SupabaseAuthCallback(){
 const [params]=useSearchParams();const [status,setStatus]=useState('checking');const [message,setMessage]=useState('Confirming your Shokd account.');const [email,setEmail]=useState('');
 useEffect(()=>{let active=true;const finish=async()=>{try{
   const hash=new URLSearchParams(window.location.hash.replace(/^#/,''));
   const providerError=hash.get('error_description')||params.get('error_description')||params.get('error');
   if(providerError)throw new Error(providerError.replace(/\+/g,' '));
   const {data,error}=await supabaseAuth.getUser();if(error)throw error;
   if(!data.user)throw new Error('The confirmation link is invalid, expired, or already used. Request a new email and try again.');
   if(!data.user.email_confirmed_at)throw new Error('Your email is not confirmed yet. Open the confirmation link from your inbox.');
   if(!active)return;setEmail(data.user.email||'');setStatus('success');setMessage('Your email is verified and your Shokd login is ready.');
   const appBase=import.meta.env.BASE_URL||'/';
   const appBasePath=appBase.endsWith('/')?appBase:appBase+'/';
   const isNewAccount = params.get('flow') === 'signup';
   const postSignupDestination = appBasePath + 'tutorial';
   const destination=params.get('flow')==='recovery'
     ? appBasePath+'reset-password'
     : !data.user.user_metadata?.username
       ? appBasePath+'complete-profile?returnTo='+encodeURIComponent(isNewAccount ? postSignupDestination : resolveAuthReturnTo(params.get('returnTo'),appBase))
       : isNewAccount
         ? postSignupDestination
         : resolveAuthReturnTo(params.get('returnTo'),appBase);
   window.setTimeout(()=>{if(active)window.location.assign(destination);},1200);
 }catch(error){if(!active)return;setStatus('error');setMessage(error.message||'Unable to complete sign-in.');}};
 finish();return()=>{active=false;};},[params]);
 return <AuthLayout icon={status==='success'?CheckCircle2:status==='error'?ShieldAlert:Loader2} title={status==='success'?'Account verified':status==='error'?'Verification failed':'Verifying account'} subtitle={message} footer={<Link to="/login" className="text-primary font-medium hover:underline">Return to log in</Link>}>
 {status==='checking'?<Loader2 className="mx-auto animate-spin"/>:status==='success'?<p className="text-sm text-center">Verified {email}. Redirecting you to Shokd...</p>:<p role="alert" className="text-sm text-center text-destructive">{message}</p>}
 </AuthLayout>;
}
