import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  'https://gztecqttasakdareljqa.supabase.co',
  'sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN'
);

const accountNav = document.getElementById('accountNav');

function renderAccountNav(session) {
  if (!accountNav) return;
  if (session?.user) {
    accountNav.textContent = '♜ PROFILE';
    accountNav.href = './profile.html';
  } else {
    accountNav.textContent = '♟ SIGN IN';
    accountNav.href = './login.html';
  }
}

const { data: { session } } = await supabase.auth.getSession();
renderAccountNav(session);

supabase.auth.onAuthStateChange((_event, nextSession) => {
  renderAccountNav(nextSession);
});
