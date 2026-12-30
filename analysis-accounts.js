import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $=id=>document.getElementById(id);
const picker=$('savedChessAccount'), source=$('gameSource'), username=$('gameUsername');
const saveButton=$('saveChessAccountBtn'), removeButton=$('removeChessAccountBtn'), status=$('fetchGamesStatus');
let accounts=[];
function showStatus(message,bad=false){status.textContent=message;status.style.color=bad?'#b02d57':'';}
function renderAccounts(selectedId=''){
  picker.replaceChildren(new Option('Choose a saved account',''));
  accounts.forEach(account=>{
    const platform=account.provider==='chesscom'?'Chess.com':'Lichess';
    picker.add(new Option(platform+' · '+account.username,account.id));
  });
  if(selectedId)picker.value=selectedId;
  removeButton.disabled=!picker.value;
}
async function loadAccounts(session){
  if(!session){accounts=[];renderAccounts();showStatus('Sign in to save your accounts. You can still review any public Chess.com or Lichess username above.');return;}
  const {data,error}=await supabase.from('player_chess_accounts').select('id,provider,username,created_at').order('provider').order('username');
  if(error){showStatus('Could not load saved accounts: '+error.message,true);return;}
  accounts=data||[];renderAccounts();
  if(!accounts.length)showStatus('No saved accounts yet. Enter one of your usernames above and choose SAVE THIS ACCOUNT. To review a friend, enter their public username and fetch games.');
}
picker.addEventListener('change',()=>{
  const account=accounts.find(item=>item.id===picker.value);
  removeButton.disabled=!account;
  if(!account)return;
  source.value=account.provider;username.value=account.username;
  $('fetchGamesStatus').textContent='Selected saved '+(account.provider==='chesscom'?'Chess.com':'Lichess')+' account '+account.username+'. Fetch recent public games when ready.';
});
saveButton.addEventListener('click',async()=>{
  const provider=source.value,handle=username.value.trim();
  if(!/^[a-zA-Z0-9_-]{2,30}$/.test(handle)){showStatus('Enter a valid Chess.com or Lichess username first.',true);return;}
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){showStatus('Sign in first to save accounts to your profile.',true);return;}
  saveButton.disabled=true;
  const {data,error}=await supabase.from('player_chess_accounts').insert({user_id:session.user.id,provider,username:handle}).select('id,provider,username,created_at').single();
  saveButton.disabled=false;
  if(error){showStatus(error.code==='23505'?'That account is already saved.':error.message,true);return;}
  accounts.push(data);accounts.sort((a,b)=>a.provider.localeCompare(b.provider)||a.username.localeCompare(b.username));
  renderAccounts(data.id);showStatus('Saved '+(provider==='chesscom'?'Chess.com':'Lichess')+' account '+handle+'.');
});
removeButton.addEventListener('click',async()=>{
  const id=picker.value;if(!id)return;
  const account=accounts.find(item=>item.id===id);if(!account)return;
  removeButton.disabled=true;
  const {error}=await supabase.from('player_chess_accounts').delete().eq('id',id);
  if(error){removeButton.disabled=false;showStatus('Could not remove account: '+error.message,true);return;}
  accounts=accounts.filter(item=>item.id!==id);renderAccounts();
  showStatus('Removed saved account '+account.username+'.');
});
supabase.auth.onAuthStateChange((_event,session)=>{loadAccounts(session);});
supabase.auth.getSession().then(({data:{session}})=>loadAccounts(session));
