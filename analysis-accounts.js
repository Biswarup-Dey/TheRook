import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const picker=document.getElementById('savedChessAccount');
const source=document.getElementById('gameSource');
const username=document.getElementById('gameUsername');
const status=document.getElementById('fetchGamesStatus');
async function load(session){
  if(!session){status.textContent='Sign in to load your saved accounts. You can still enter any public username above.';return}
  const {data,error}=await supabase.from('player_chess_accounts').select('id,provider,username').order('provider').order('username');
  if(error){status.textContent='Could not load your saved accounts: '+error.message;return}
  picker.replaceChildren(new Option('Choose a saved account',''));
  for(const account of data||[])picker.add(new Option((account.provider==='chesscom'?'Chess.com':'Lichess')+' · '+account.username,account.id));
  if(!data?.length)status.textContent='No saved accounts yet. Add them from your profile. You can still review a friend by entering their username above.';
}
picker.addEventListener('change',async()=>{
  const {data:{session}}=await supabase.auth.getSession();if(!session||!picker.value)return;
  const {data}=await supabase.from('player_chess_accounts').select('provider,username').eq('id',picker.value).single();
  if(data){source.value=data.provider;username.value=data.username;status.textContent='Saved '+(data.provider==='chesscom'?'Chess.com':'Lichess')+' account selected. Fetch recent games when ready.'}
});
supabase.auth.onAuthStateChange((_event,session)=>load(session));
supabase.auth.getSession().then(({data:{session}})=>load(session));
