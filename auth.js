import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  'https://gztecqttasakdareljqa.supabase.co',
  'sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN'
);

const form = document.querySelector('#auth-form');
const username = document.querySelector('#username');
const password = document.querySelector('#password');
const confirmPassword = document.querySelector('#confirm-password');
const acceptTerms = document.querySelector('#accept-terms');
const submit = document.querySelector('#submit');
const status = document.querySelector('#status');
const account = document.querySelector('#account');
const userEmail = document.querySelector('#user-email');
const mode = document.body.dataset.authMode || 'signin';

function accountEmail() {
  return username.value.trim().toLowerCase() + '@accounts.therook.app';
}

function showUser(user) {
  if (!user) return;
  const next = new URLSearchParams(location.search).get('next');
  if (next) {
    const destination = new URL(next, location.href);
    if (destination.origin === location.origin) {
      location.replace(destination.href);
      return;
    }
  }
  account.hidden = false;
  form.hidden = true;
  document.querySelector('#switch-auth').hidden = true;
  userEmail.textContent = user.user_metadata?.username || user.email?.split('@')[0] || 'your account';
  status.textContent = 'You’re signed in. Your session will be restored on this device.';
}

const switchAuth = document.querySelector('#switch-auth');
const nextPath = new URLSearchParams(location.search).get('next');
if (nextPath) switchAuth.href += '?next=' + encodeURIComponent(nextPath);

form.addEventListener('submit', async event => {
  event.preventDefault();

  if (mode === 'signup') {
    if (password.value !== confirmPassword.value) {
      status.textContent = 'Your passwords do not match.';
      confirmPassword.focus();
      return;
    }
    if (!acceptTerms.checked) {
      status.textContent = 'Please accept the Terms & Conditions before creating an account.';
      return;
    }
  }

  submit.disabled = true;
  status.textContent = mode === 'signin' ? 'Signing in…' : 'Creating your account…';

  try {
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({
          email: accountEmail(),
          password: password.value
        })
      : await supabase.auth.signUp({
          email: accountEmail(),
          password: password.value,
          options: { data: { username: username.value.trim() } }
        });

    if (result.error) throw result.error;
    if (result.data.session) {
      showUser(result.data.user);
    } else if (mode === 'signup') {
      status.textContent = 'Account created. If email confirmation is enabled, complete that step, then sign in with your username and password.';
    } else {
      status.textContent = 'Signed in.';
    }
  } catch (error) {
    status.textContent = error.message || 'Authentication failed. Please try again.';
  } finally {
    submit.disabled = false;
  }
});

document.querySelector('#signout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    status.textContent = error.message;
    return;
  }
  account.hidden = true;
  form.hidden = false;
  switchAuth.hidden = false;
  password.value = '';
  if (confirmPassword) confirmPassword.value = '';
  status.textContent = 'You’ve signed out.';
});

supabase.auth.getSession().then(({ data: { session } }) => {
  if (session) showUser(session.user);
});
supabase.auth.onAuthStateChange((_event, session) => {
  if (session) showUser(session.user);
});
