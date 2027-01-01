import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),playerId=params.get('id');
const fallback='./Assets/Default.jpg';
function show(id){$(id).hidden=false}
function hide(id){$(id).hidden=true}
async function loadProfile(){
 const {data:{session}}=await supabase.auth.getSession();
 hide('profileLoading');
 if(!session){show('signedOut');return}
 if(!playerId){show('profileMissing');return}
 const {data,error}=await supabase.rpc('get_public_player_profile',{p_user_id:playerId});
 if(error){$('profileLoading').textContent='Profile lookup failed: '+error.message;show('profileLoading');return}
 const profile=Array.isArray(data)?data[0]:data;
 if(!profile){show('profileMissing');return}
 $('profileName').textContent=profile.username;
 $('profileBio').textContent=profile.bio||'No bio yet. The silence is either mysterious or excellent opening prep.';
 const avatar=$('profileAvatar');
 avatar.src=fallback;
 if(profile.avatar_path){
  const {data:photo}=await supabase.storage.from('profile-photos').createSignedUrl(profile.avatar_path,1800);
  if(photo?.signedUrl)avatar.src=photo.signedUrl;
 }
 avatar.onerror=()=>{avatar.onerror=null;avatar.src='./Assets/Logo.png'};
 if(profile.is_self){$('friendRequest').hidden=true;$('profileNote').textContent='This is your own profile. Your future rival is still out there.'}
 else{
  const {data:social,error:socialError}=await supabase.rpc('get_social_snapshot');
  const state=socialError?null:(social||{});
  const alreadyFriend=(state?.friends||[]).some(friend=>friend.id===profile.user_id);
  const pending=(state?.requests||[]).some(request=>request.id&&request.username?.toLowerCase()===profile.username.toLowerCase());
  if(alreadyFriend){$('friendRequest').hidden=true;$('profileNote').textContent='You are already friends. Go challenge them to a game.'}
  else if(pending){$('friendRequest').hidden=true;$('profileNote').textContent='A friend request is already pending.'}
  else $('friendRequest').addEventListener('click',sendRequest)
 }
 show('profileCard')
}
async function sendRequest(){
 const button=$('friendRequest');button.disabled=true;
 const {error}=await supabase.rpc('send_friend_request',{p_username:$('profileName').textContent});
 if(error){$('profileNote').textContent=error.message;button.disabled=false;return}
 button.textContent='REQUEST SENT';$('profileNote').textContent='Request sent. You have officially made your blunders a two-player sport.'
}
loadProfile().catch(error=>{hide('profileLoading');show('profileMissing');console.error(error)});
