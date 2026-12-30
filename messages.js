import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient('https://gztecqttasakdareljqa.supabase.co', 'sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $ = id => document.getElementById(id);
const DEFAULT_AVATAR = './Assets/Default.jpg';
let session = null;
let friends = [];
let selectedFriend = null;
let previewByFriend = new Map();
let loading = false;

function setDefault(image) {
  image.src = DEFAULT_AVATAR;
  image.onerror = () => {
    image.onerror = null;
    image.src = DEFAULT_AVATAR;
  };
}

async function avatarFor(userId) {
  try {
    const { data: profile } = await supabase.from('player_profiles')
      .select('avatar_path').eq('user_id', userId).maybeSingle();
    if (!profile?.avatar_path) return DEFAULT_AVATAR;
    const { data } = await supabase.storage.from('profile-photos')
      .createSignedUrl(profile.avatar_path, 3600);
    return data?.signedUrl || DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}

function timeLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

async function fetchSnapshot() {
  if (loading) return;
  loading = true;
  const { data, error } = await supabase.rpc('get_social_snapshot');
  loading = false;
  if (error) {
    $('messageStatus').textContent = 'Inbox could not load: ' + error.message;
    return;
  }
  friends = data?.friends || [];
  const { data: recent } = await supabase.from('friend_messages')
    .select('sender_id,receiver_id,body,created_at')
    .or('sender_id.eq.' + session.user.id + ',receiver_id.eq.' + session.user.id)
    .order('created_at', { ascending: false })
    .limit(300);
  previewByFriend = new Map();
  for (const message of recent || []) {
    const otherId = message.sender_id === session.user.id ? message.receiver_id : message.sender_id;
    if (!previewByFriend.has(otherId)) previewByFriend.set(otherId, message);
  }
  await renderConversations();
}

async function renderConversations() {
  const list = $('conversationList');
  list.replaceChildren();
  const query = $('conversationSearch').value.trim().toLowerCase();
  const ordered = [...friends].sort((a, b) => {
    const timeA = new Date(previewByFriend.get(a.id)?.created_at || 0).getTime();
    const timeB = new Date(previewByFriend.get(b.id)?.created_at || 0).getTime();
    return timeB - timeA;
  }).filter(friend => friend.username.toLowerCase().includes(query));
  $('conversationCount').textContent = String(ordered.length);
  if (!ordered.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = query ? 'No rival by that name. Try the actual username.' : 'No conversations yet. Add a friend, then start with a suspiciously sincere “nice move”.';
    list.append(p);
    return;
  }
  for (const friend of ordered) {
    const preview = previewByFriend.get(friend.id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'conversation' + (selectedFriend?.id === friend.id ? ' active' : '');
    const image = document.createElement('img');
    image.className = 'conversation-avatar';
    image.alt = friend.username + ' profile photo';
    image.src = await avatarFor(friend.id);
    image.onerror = () => {
      if (image.dataset.fallbackApplied === 'true') { image.onerror = null; image.src = './Assets/Logo.png'; }
      else { image.dataset.fallbackApplied = 'true'; image.src = DEFAULT_AVATAR; }
    };
    const copy = document.createElement('span');
    copy.className = 'conversation-copy';
    const name = document.createElement('span');
    name.className = 'conversation-name';
    name.textContent = friend.username;
    const snippet = document.createElement('span');
    snippet.className = 'conversation-preview';
    snippet.textContent = preview ? (preview.sender_id === session.user.id ? 'You: ' : '') + preview.body : 'No messages yet. Say something nice?';
    copy.append(name, snippet);
    const time = document.createElement('span');
    time.className = 'conversation-time';
    time.textContent = timeLabel(preview?.created_at);
    button.append(image, copy, time);
    button.addEventListener('click', () => openConversation(friend));
    list.append(button);
  }
}

async function openConversation(friend) {
  selectedFriend = friend;
  $('threadName').textContent = friend.username;
  $('threadCaption').textContent = 'Compliments accepted. Excuses lightly archived.';
  $('threadProfile').href = './friends.html';
  $('messageInput').disabled = false;
  $('messageForm').querySelector('button').disabled = false;
  $('messageStatus').textContent = '';
  await renderConversations();
  await loadMessages();
}

async function loadMessages() {
  if (!selectedFriend) return;
  const userId = session.user.id;
  const friendId = selectedFriend.id;
  const filter = 'and(sender_id.eq.' + userId + ',receiver_id.eq.' + friendId + '),and(sender_id.eq.' + friendId + ',receiver_id.eq.' + userId + ')';
  const { data, error } = await supabase.from('friend_messages')
    .select('id,sender_id,receiver_id,body,created_at')
    .or(filter).order('created_at', { ascending: true }).limit(50);
  if (error) {
    $('messageStatus').textContent = 'Chat loading failed. Even the database needs a breather.';
    return;
  }
  const box = $('messageList');
  box.replaceChildren();
  if (!data?.length) {
    const empty = document.createElement('div');
    empty.className = 'thread-empty';
    empty.innerHTML = '<span aria-hidden="true">♟</span><p>No messages yet. Start with “nice move” and see if they believe you.</p>';
    box.append(empty);
    return;
  }
  for (const message of data) {
    const bubble = document.createElement('div');
    bubble.className = 'bubble' + (message.sender_id === userId ? ' mine' : '');
    const body = document.createElement('span');
    body.textContent = message.body;
    const meta = document.createElement('small');
    meta.textContent = (message.sender_id === userId ? 'YOU' : selectedFriend.username.toUpperCase()) + ' · ' +
      new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    bubble.append(body, meta);
    box.append(bubble);
  }
  box.scrollTop = box.scrollHeight;
}

$('conversationSearch').addEventListener('input', renderConversations);
$('messageForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!selectedFriend) return;
  const input = $('messageInput');
  const body = input.value.trim();
  if (!body) return;
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  const { error } = await supabase.from('friend_messages').insert({
    sender_id: session.user.id,
    receiver_id: selectedFriend.id,
    body
  });
  button.disabled = false;
  if (error) {
    $('messageStatus').textContent = error.message;
    return;
  }
  input.value = '';
  $('messageStatus').textContent = '';
  await fetchSnapshot();
  await loadMessages();
});

const { data: { session: initialSession } } = await supabase.auth.getSession();
session = initialSession;
if (!session) {
  $('signedOut').hidden = false;
} else {
  $('inbox').hidden = false;
  await fetchSnapshot();
  const channel = supabase.channel('inbox-live-' + session.user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_messages' }, async () => {
      await fetchSnapshot();
      if (selectedFriend) await loadMessages();
    })
    .subscribe();
  setInterval(async () => {
    await fetchSnapshot();
    if (selectedFriend) await loadMessages();
  }, 15000);
}
