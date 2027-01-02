import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),playerId=params.get('id');
const fallback='./Assets/Default.jpg';
function show(id){$(id).hidden=false}
function hide(id){$(id).hidden=true}
function getThemeCatalog(){
 if(window.TheRookThemeCatalog)return Promise.resolve(window.TheRookThemeCatalog);
 return new Promise(resolve=>{
  const timer=setTimeout(()=>resolve(window.TheRookThemeCatalog||null),5000);
  window.addEventListener('therook-theme-catalog-ready',()=>{clearTimeout(timer);resolve(window.TheRookThemeCatalog||null)},{once:true});
 });
}
async function renderThemeOverview(profile,detailsAvailable){
 const catalog=await getThemeCatalog();
 const hasBoardTheme=detailsAvailable&&!!catalog?.board?.[profile.board_theme];
 const hasSiteTheme=detailsAvailable&&!!catalog?.website?.[profile.site_theme];
 const boardKey=hasBoardTheme?profile.board_theme:'classic';
 const siteKey=hasSiteTheme?profile.site_theme:'classic';
 const board=catalog?.board?.[boardKey];
 const website=catalog?.website?.[siteKey];
 $('profileBoardTheme').textContent=hasBoardTheme?(catalog?.boardLabels?.[boardKey]||boardKey):'NOT SHARED YET';
 $('profileWebsiteTheme').textContent=hasSiteTheme?(catalog?.websiteLabels?.[siteKey]||siteKey):'NOT SHARED YET';
 $('profileThemeNote').hidden=hasBoardTheme&&hasSiteTheme;
 if(!detailsAvailable)$('profileThemeNote').textContent='Theme details are unavailable until profile updates are applied.';
 else if(!hasBoardTheme||!hasSiteTheme)$('profileThemeNote').textContent='Theme details appear after this player opens an updated TheRook page.';
 $('profileBoardPreview').hidden=!hasBoardTheme;
 $('profileSiteSwatches').hidden=!hasSiteTheme;
 if(website&&hasSiteTheme){
  const swatches=$('profileSiteSwatches');
  for(const [property,color] of Object.entries(website))document.documentElement.style.setProperty(property,color);
  document.documentElement.dataset.profileWebsiteTheme=siteKey;
  const themeColor=document.querySelector('meta[name="theme-color"]');
  if(themeColor)themeColor.content=website['--yellow'];
  swatches.style.setProperty('--theme-swatch-bg',website['--yellow']);
  swatches.style.setProperty('--theme-swatch-surface',website['--surface']);
  swatches.style.setProperty('--theme-swatch-accent',website['--pink']);
  swatches.style.setProperty('--theme-swatch-blue',website['--blue']);
  swatches.style.setProperty('--theme-swatch-ink',website['--ink']);
  swatches.setAttribute('aria-label',catalog.websiteLabels?.[siteKey]+' website palette sample');
 }
 if(!board)return;
 const preview=$('profileBoardPreview');
 preview.style.setProperty('--preview-light',board.light);
 preview.style.setProperty('--preview-dark',board.dark);
 preview.style.setProperty('--preview-piece-white',board.white);
 preview.style.setProperty('--preview-piece-black',board.black);
 preview.style.setProperty('--preview-piece-edge',board.edge);
 preview.style.setProperty('--preview-piece-shadow',board.shadow);
 const glyphs={w:{k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'},b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}};
 const backRank=['r','n','b','q','k','b','n','r'];
 const arrangement=[backRank.map(type=>'b'+type),Array(8).fill('bp'),...Array.from({length:4},()=>Array(8).fill(null)),Array(8).fill('wp'),backRank.map(type=>'w'+type)];
 preview.replaceChildren();
 arrangement.forEach((rank,row)=>rank.forEach((piece,column)=>{
  const cell=document.createElement('span');
  cell.className='profile-board-square '+((row+column)%2===0?'light':'dark');
  if(piece){const color=piece[0],type=piece[1],glyph=document.createElement('span');glyph.className='profile-board-piece '+(color==='w'?'white':'black');glyph.textContent=glyphs[color][type];cell.append(glyph)}
  preview.append(cell);
 }));
}
function renderFriends(friends,detailsAvailable){
 const list=$('profileFriends');
 const entries=(Array.isArray(friends)?friends:[]).filter(friend=>friend?.user_id&&friend?.username);
 $('profileFriendsCount').textContent=detailsAvailable?entries.length+' '+(entries.length===1?'FRIEND':'FRIENDS'):'UNAVAILABLE';
 list.replaceChildren();
 if(!entries.length){const empty=document.createElement('p');empty.className='empty';empty.textContent=detailsAvailable?'No friends on the roster yet.':'Friend details will appear after the profile update is applied.';list.append(empty);return}
 for(const friend of entries){
  const link=document.createElement('a');link.className='profile-friend';link.href='./player.html?id='+encodeURIComponent(friend.user_id);
  const name=document.createElement('span');name.textContent='♟ '+friend.username;link.append(name);
  if(friend.is_viewer){const badge=document.createElement('small');badge.className='mutual-badge';badge.textContent='YOU';link.append(badge)}
  else if(friend.is_mutual){const badge=document.createElement('small');badge.className='mutual-badge';badge.textContent='MUTUAL';link.append(badge)}
  list.append(link);
 }
}
function renderRecord(profile,detailsAvailable){
 $('profileRecordLabel').textContent=profile.is_self?'YOUR FRIEND MATCH RECORD':'YOUR HEAD TO HEAD';
 $('profileWins').textContent=detailsAvailable?String(Number(profile.wins)||0):'—';
 $('profileLosses').textContent=detailsAvailable?String(Number(profile.losses)||0):'—';
 $('profileDraws').textContent=detailsAvailable?String(Number(profile.draws)||0):'—';
}
async function loadProfile(){
 const {data:{session}}=await supabase.auth.getSession();
 hide('profileLoading');
 if(!session){show('signedOut');return}
 if(!playerId){show('profileMissing');return}
 let {data,error}=await supabase.rpc('get_player_profile_overview',{p_user_id:playerId});
 let detailsAvailable=!error;
 if(error)({data,error}=await supabase.rpc('get_public_player_profile',{p_user_id:playerId}));
 if(error){$('profileLoading').textContent='Profile lookup failed: '+error.message;show('profileLoading');return}
 const profile=Array.isArray(data)?data[0]:data;
 if(!profile){show('profileMissing');return}
 $('profileName').textContent=profile.username;
 $('profileBio').textContent=profile.bio||'No bio yet. The silence is either mysterious or excellent opening prep.';
 renderFriends(profile.friends,detailsAvailable);
 renderRecord(profile,detailsAvailable);
 await renderThemeOverview(profile,detailsAvailable);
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
