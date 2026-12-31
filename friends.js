import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Chess } from 'https://esm.sh/chess.js@1.4.0';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $=id=>document.getElementById(id);
let session=null,social={friends:[],requests:[],game_challenges:[],matches:[]},chatFriend=null,activeMatch=null,game=new Chess(),selectedSquare=null,busy=false;
const pieces={w:{k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'},b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}};
function note(text,bad=false){$('globalStatus').textContent=text;$('globalStatus').style.color=bad?'#b0225d':''}
function handle(id){return String(id||'').slice(0,36)}
function makeButton(label,action,alt=false){const b=document.createElement('button');b.type='button';b.className='small-button'+(alt?' alt':'');b.textContent=label;b.addEventListener('click',action);return b}
async function getSnapshot(){
 const {data,error}=await supabase.rpc('get_social_snapshot');
 if(error)throw error;social=data||{friends:[],requests:[],game_challenges:[],matches:[]};await renderSocial();
}
async function getAvatar(id){
 const fallback='./Assets/Default.jpg';
 try{
  const {data:profile}=await supabase.from('player_profiles').select('avatar_path').eq('user_id',id).maybeSingle();
  if(!profile?.avatar_path)return fallback;
  const {data}=await supabase.storage.from('profile-photos').createSignedUrl(profile.avatar_path,3600);
  return data?.signedUrl||fallback;
 }catch{return fallback}
}
async function renderSocial(){
 const friends=$('friendList'),requests=$('requestList'),challenges=$('gameChallengeList'),matches=$('matchList');
 friends.replaceChildren();requests.replaceChildren();challenges.replaceChildren();matches.replaceChildren();
 if(!social.friends?.length){const p=document.createElement('p');p.className='empty';p.textContent='Your friend list is quieter than your opening prep.';friends.append(p)}
 for(const friend of social.friends||[]){
  const row=document.createElement('div');row.className='friend-row';
  const identity=document.createElement('div');identity.className='friend-identity';
  const avatar=document.createElement('img');avatar.className='friend-avatar';avatar.alt=friend.username+' profile photo';avatar.src=await getAvatar(friend.id);avatar.onerror=()=>{if(avatar.dataset.fallbackApplied==='true'){avatar.onerror=null;avatar.src='./Assets/Logo.png'}else{avatar.dataset.fallbackApplied='true';avatar.src='./Assets/Default.jpg'}};
  const name=document.createElement('strong');name.textContent='♟ '+friend.username;identity.append(avatar,name);
  const actions=document.createElement('div');actions.className='row-actions';
  actions.append(makeButton('CHAT',()=>openChat(friend),true),makeButton('CHALLENGE',()=>challenge(friend)));
  row.append(identity,actions);friends.append(row)
 }
 const pending=social.requests||[];
 if(!pending.length){const p=document.createElement('p');p.className='empty';p.textContent='No pending friend requests. Suspiciously peaceful.';requests.append(p)}
 for(const request of pending){
  const row=document.createElement('div');row.className='request-row';const name=document.createElement('strong');name.textContent=(request.direction==='incoming'?'♞ '+request.username+' wants the smoke':'Waiting on '+request.username+'…');row.append(name);
  if(request.direction==='incoming'){const actions=document.createElement('div');actions.className='row-actions';actions.append(makeButton('ACCEPT',()=>respond(request.id,true)),makeButton('DECLINE',()=>respond(request.id,false),true));row.append(actions)}requests.append(row)
 }
 const gameChallenges=social.game_challenges||[];
 if(!gameChallenges.length){const p=document.createElement('p');p.className='empty';p.textContent='No game invitations waiting. For now, the board is peaceful.';challenges.append(p)}
 for(const challenge of gameChallenges){const row=document.createElement('div');row.className='request-row';const name=document.createElement('strong');name.textContent=challenge.direction==='incoming'?'♟ '+challenge.username+' challenged you':'Waiting for '+challenge.username+' to accept…';row.append(name);if(challenge.direction==='incoming'){const actions=document.createElement('div');actions.className='row-actions';actions.append(makeButton('ACCEPT · RANDOM SIDES',()=>answerChallenge(challenge.id,true)),makeButton('DECLINE',()=>answerChallenge(challenge.id,false),true));row.append(actions)}challenges.append(row)}
 if(!social.matches?.length){const p=document.createElement('p');p.className='empty';p.textContent='Challenge a friend to start a game.';matches.append(p)}
 for(const match of social.matches||[]){
  const other=match.white_id===session.user.id?match.black:match.white;
  const row=document.createElement('div');row.className='match-row';const title=document.createElement('strong');title.textContent='vs '+other+' · '+(match.turn_user_id===session.user.id?'YOUR TURN':'THEIR TURN')+(match.draw_offer_by?' · DRAW OFFERED':'');row.append(title,makeButton('OPEN BOARD',()=>openMatch(match.id)));matches.append(row)
 }
}
async function respond(id,accept){try{const {error}=await supabase.rpc('respond_friend_request',{p_request_id:id,p_accept:accept});if(error)throw error;note(accept?'Friend accepted. Your future blunders are now a group project.':'Request declined. A rare defensive masterclass.');await getSnapshot()}catch(e){note(e.message,true)}}
let searchTimer=null,searchVersion=0;
function renderPlayerSuggestions(rows){
 const box=$('searchResults');box.replaceChildren();
 if(!rows?.length){const p=document.createElement('p');p.className='empty';p.textContent='No close matches. Chess has many usernames and even more ways to disappoint.';box.append(p);return}
 for(const player of rows){
  const row=document.createElement('div');row.className='search-result';
  const name=document.createElement('strong');name.textContent='♟ '+player.username;
  const link=document.createElement('a');link.className='small-button';link.href='./player.html?id='+encodeURIComponent(player.user_id);link.textContent='VIEW PROFILE';
  row.append(name,link);box.append(row)
 }
}
async function searchPlayers(){
 const query=$('friendUsername').value.trim(),version=++searchVersion;
 if(query.length<2){$('searchResults').replaceChildren();const p=document.createElement('p');p.className='empty';p.textContent='Type at least 2 letters to summon likely blunderers.';$('searchResults').append(p);return}
 if(!/^[A-Za-z0-9_]{2,20}$/.test(query)){note('Usernames use letters, numbers, or underscores. The board is complicated enough.',true);return}
 $('searchResults').replaceChildren();const loading=document.createElement('p');loading.className='empty';loading.textContent='Checking the username archives…';$('searchResults').append(loading);
 const {data,error}=await supabase.rpc('search_public_players',{p_query:query});
 if(version!==searchVersion)return;
 if(error){note(error.message,true);return}
 renderPlayerSuggestions(data||[])
}
$('friendForm').addEventListener('submit',async e=>{e.preventDefault();clearTimeout(searchTimer);await searchPlayers()});
$('friendUsername').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(searchPlayers,250)});
function openChat(friend){chatFriend=friend;$('chatTarget').textContent='CHAT WITH '+friend.username.toUpperCase();$('chatInput').disabled=false;$('chatForm').querySelector('button').disabled=false;loadChat()}
async function loadChat(){
 if(!chatFriend)return;
 const uid=session.user.id,fid=chatFriend.id;
 const filter='and(sender_id.eq.'+uid+',receiver_id.eq.'+fid+'),and(sender_id.eq.'+fid+',receiver_id.eq.'+uid+')';
 const {data,error}=await supabase.from('friend_messages').select('id,sender_id,receiver_id,body,created_at').or(filter).order('created_at',{ascending:false}).limit(50);
 if(error){$('chatMessages').textContent='Chat loading failed. Even the database needs a breather.';return}
 const box=$('chatMessages');box.replaceChildren();
 const rows=(data||[]).reverse();
 if(!rows.length){const p=document.createElement('p');p.className='empty';p.textContent='No messages yet. Start with “nice move” and see if they believe you.';box.append(p)}
 for(const message of rows){const bubble=document.createElement('div');bubble.className='bubble'+(message.sender_id===uid?' mine':'');const body=document.createElement('span');body.textContent=message.body;const meta=document.createElement('small');meta.textContent=(message.sender_id===uid?'YOU':'THEM')+' · '+new Date(message.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});bubble.append(body,meta);box.append(bubble)}
 box.scrollTop=box.scrollHeight
}
$('chatForm').addEventListener('submit',async e=>{e.preventDefault();if(!chatFriend)return;const input=$('chatInput'),body=input.value.trim();if(!body)return;const button=e.currentTarget.querySelector('button');button.disabled=true;const {error}=await supabase.from('friend_messages').insert({sender_id:session.user.id,receiver_id:chatFriend.id,body});button.disabled=false;if(error){note(error.message,true);return}input.value='';await loadChat()});
async function challenge(friend){try{const {error}=await supabase.rpc('create_friend_challenge',{p_friend_id:friend.id});if(error)throw error;note('Challenge sent. They must accept before play; sides are chosen at random.');await getSnapshot()}catch(e){note(e.message,true)}}
async function answerChallenge(id,accept){try{const {data,error}=await supabase.rpc('respond_friend_challenge',{p_challenge_id:id,p_accept:accept});if(error)throw error;if(!accept){note('Challenge declined. The opening remains safely theoretical.');await getSnapshot();return}note('Challenge accepted. White was assigned by the chess gods’ coin flip.');await getSnapshot();if(data)await openMatch(data)}catch(e){note(e.message,true)}}
async function openMatch(id){
 const {data,error}=await supabase.from('friend_matches').select('*').eq('id',id).single();
 if(error){$('gameStatus').textContent='Could not open this match: '+error.message;return}
 activeMatch=data;game=new Chess(data.fen);selectedSquare=null;renderBoard();
 const iAmWhite=data.white_id===session.user.id,opponent=iAmWhite?data.black_id:data.white_id;
 const friend=social.friends.find(f=>f.id===opponent);$('gameCaption').textContent='YOU ARE '+(iAmWhite?'WHITE':'BLACK')+' · VS '+(friend?.username||'YOUR FRIEND');
 const myTurn=data.turn_user_id===session.user.id;
 const isActive=data.status==='active',offeredBy=data.draw_offer_by;
 $('matchActions').hidden=!isActive;
 $('offerDraw').hidden=!isActive||!!offeredBy;
 $('acceptDraw').hidden=!isActive||!offeredBy||offeredBy===session.user.id;
 $('declineDraw').hidden=$('acceptDraw').hidden;
 $('resignMatch').hidden=!isActive;
 $('drawOfferNote').textContent=!offeredBy?'':offeredBy===session.user.id?'Draw offered. Waiting for your friend to decide.':'Your friend offered a draw. Accept or decline below.';
 if(data.status==='finished')$('gameStatus').textContent=data.winner_id?(data.winner_id===session.user.id?'Game over. You won. Try to be normal about it.':'Game over. Your friend won. Your rematch excuse is ready.'):'Draw agreed. Nobody won, and both of you will claim you were winning.';
 else if(data.status==='resigned')$('gameStatus').textContent=data.winner_id===session.user.id?'Your friend resigned. Victory by strategic disappearance.':'You resigned. The board accepts your dramatic exit.';
 else if(offeredBy&&offeredBy!==session.user.id)$('gameStatus').textContent='Your friend offered a draw. Decide below; this is the diplomatic phase.';
 else $('gameStatus').textContent=myTurn?'Your move. The engine of friendship awaits.':'Waiting for their move. Use this time to prepare a graceful loss.';
}
function renderBoard(){
 const board=$('friendBoard');board.replaceChildren();if(!activeMatch)return;
 const isWhite=activeMatch.white_id===session.user.id;
 const ranks=isWhite?[8,7,6,5,4,3,2,1]:[1,2,3,4,5,6,7,8];
 const files=isWhite?['a','b','c','d','e','f','g','h']:['h','g','f','e','d','c','b','a'];
 const legal=selectedSquare?game.moves({square:selectedSquare,verbose:true}).map(m=>m.to):[];
 const grid=game.board();
 ranks.forEach((rank,ri)=>files.forEach((file,fi)=>{
  const square=file+rank,row=8-rank,col=file.charCodeAt(0)-97,piece=grid[row][col];
  const cell=document.createElement('button');
  cell.type='button';
  cell.className='square '+((ri+fi)%2?'dark':'light')+(square===selectedSquare?' selected':'')+(legal.includes(square)?' legal':'');
  cell.setAttribute('aria-label',square+(piece?' '+(piece.color==='w'?'white ':'black ')+piece.type:' empty'));
  if(piece){
   const glyph=document.createElement('span');
   glyph.className='piece '+(piece.color==='w'?'white':'black');
   glyph.textContent=pieces[piece.color][piece.type];
   cell.append(glyph);
  }
  cell.addEventListener('click',()=>clickSquare(square));
  board.append(cell);
 }));
}
async function clickSquare(sq){
 if(!activeMatch||busy||activeMatch.turn_user_id!==session.user.id)return;
 if(selectedSquare){const preview=new Chess(game.fen());let move;try{move=preview.move({from:selectedSquare,to:sq,promotion:'q'})}catch{}if(move){await submitMove(preview,move);return}}
 const piece=game.get(sq);selectedSquare=piece&&piece.color===game.turn()?sq:null;renderBoard()
}
async function submitMove(next,move){
 busy=true;$('gameStatus').textContent='Checking that move… the board has a tiny bouncer.';
 const {data,error}=await supabase.functions.invoke('friend-move',{body:{match_id:activeMatch.id,san:move.san}});
 busy=false;
 if(error){$('gameStatus').textContent=error.message||'Move could not be saved.';return}
 game=next;selectedSquare=null;await openMatch(activeMatch.id);await getSnapshot();
 if(data.game_over)$('gameStatus').textContent=data.winner_id?'Checkmate. A beautiful finish. Please remain unbearable for only 30 seconds.':'Draw. Nobody won, yet everyone will claim they did.';
 else if(move.san.includes('+'))$('gameStatus').textContent='Check! That was sharp. Your opponent has entered the “I meant to do that” phase.';
 else $('gameStatus').textContent='Good move. Annoyingly good. Your opponent is up.';
}
$('offerDraw').addEventListener('click',async()=>{if(!activeMatch)return;const {error}=await supabase.rpc('offer_friend_draw',{p_match_id:activeMatch.id});if(error){$('gameStatus').textContent=error.message;return}await openMatch(activeMatch.id);await getSnapshot()});
$('acceptDraw').addEventListener('click',()=>respondToDraw(true));
$('declineDraw').addEventListener('click',()=>respondToDraw(false));
async function respondToDraw(accept){if(!activeMatch)return;const {error}=await supabase.rpc('respond_friend_draw',{p_match_id:activeMatch.id,p_accept:accept});if(error){$('gameStatus').textContent=error.message;return}await openMatch(activeMatch.id);await getSnapshot()}
$('resignMatch').addEventListener('click',async()=>{if(!activeMatch||!window.confirm('Resign this game? Your friend gets the win.'))return;const {error}=await supabase.rpc('resign_friend_match',{p_match_id:activeMatch.id});if(error){$('gameStatus').textContent=error.message;return}await openMatch(activeMatch.id);await getSnapshot()});
const {data:{session:initial}}=await supabase.auth.getSession();session=initial;
if(!session){$('signedOut').hidden=false}else{$('socialApp').hidden=false;await getSnapshot()}
if(session){
 const channel=supabase.channel('friends-live-'+session.user.id)
 .on('postgres_changes',{event:'*',schema:'public',table:'friend_messages'},()=>{if(chatFriend)loadChat()})
 .on('postgres_changes',{event:'*',schema:'public',table:'friend_matches'},async payload=>{if(activeMatch&&payload.new?.id===activeMatch.id){await openMatch(activeMatch.id);await getSnapshot()}})
 .subscribe();
 setInterval(()=>{getSnapshot();if(activeMatch)openMatch(activeMatch.id);if(chatFriend)loadChat()},10000)
}
