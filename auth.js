import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const form=document.querySelector('#auth-form'), username=document.querySelector('#username'), password=document.querySelector('#password');
const submit=document.querySelector('#submit'), toggle=document.querySelector('#toggle'), status=document.querySelector('#status');
const account=document.querySelector('#account'), userEmail=document.querySelector('#user-email');
let mode='signup';
function accountEmail(){return username.value.trim().toLowerCase()+'@accounts.therook.app';}
function setMode(next){mode=next;submit.textContent=mode==='signin'?'Sign in':'Create account';toggle.textContent=mode==='signin'?'New here? Create an account':'Already have an account? Sign in';password.autocomplete=mode==='signin'?'current-password':'new-password';status.textContent='';}
function showUser(user){
 if(!user)return;
 const next=new URLSearchParams(location.search).get('next');
 if(next){
  const destination=new URL(next,location.href);
  if(destination.origin===location.origin){location.replace(destination.href);return;}
 }
 account.hidden=false;form.hidden=true;toggle.hidden=true;
 userEmail.textContent=user.user_metadata?.username||user.email?.split('@')[0]||'your account';
 status.textContent='You’re signed in. Your session will be restored on this device.';
}
setMode(mode);
toggle.addEventListener('click',()=>setMode(mode==='signin'?'signup':'signin'));
form.addEventListener('submit',async event=>{event.preventDefault();submit.disabled=true;status.textContent=mode==='signin'?'Signing in…':'Creating your account…';try{const result=mode==='signin'?await supabase.auth.signInWithPassword({email:accountEmail(),password:password.value}):await supabase.auth.signUp({email:accountEmail(),password:password.value,options:{data:{username:username.value.trim()}}});if(result.error)throw result.error;if(result.data.session)showUser(result.data.user);else if(mode==='signup')status.textContent='Account created. Sign in with your username and password.';else status.textContent='Signed in.';}catch(error){status.textContent=error.message||'Authentication failed. Please try again.';}finally{submit.disabled=false;}});
document.querySelector('#signout').addEventListener('click',async()=>{const {error}=await supabase.auth.signOut();if(error){status.textContent=error.message;return}account.hidden=true;form.hidden=false;toggle.hidden=false;password.value='';status.textContent='You’ve signed out.';});
supabase.auth.getSession().then(({data:{session}})=>{if(session)showUser(session.user)});
supabase.auth.onAuthStateChange((_event,session)=>{if(session)showUser(session.user)});
