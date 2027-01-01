import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient('https://gztecqttasakdareljqa.supabase.co', 'sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $ = id => document.getElementById(id);
const DEFAULT_AVATAR = 'Assets/Default.jpg';
const avatar = $('avatarPreview');
let avatarPath = null;

function showDefaultAvatar() {
  avatar.dataset.fallbackApplied = 'true';
  avatar.src = DEFAULT_AVATAR;
}
avatar.onerror = () => {
  if (avatar.dataset.fallbackApplied === 'true') {
    avatar.onerror = null;
    avatar.src = 'Assets/Logo.png';
  } else {
    showDefaultAvatar();
  }
};

const { data: { session } } = await supabase.auth.getSession();
if (!session) {
  // Profile customization is private: send signed-out visitors to authentication,
  // then return them here after they sign in.
  const returnTo = encodeURIComponent('./profile.html');
  location.replace('./login.html?next=' + returnTo);
} else {
  $('profile').hidden = false;
  $('profileSignOut').addEventListener('click', async () => {
    const button = $('profileSignOut');
    button.disabled = true;
    button.textContent = 'SIGNING OUT…';
    const { error } = await supabase.auth.signOut();
    if (error) {
      $('status').textContent = 'Could not sign out: ' + error.message;
      button.disabled = false;
      button.textContent = 'LOG OUT';
      return;
    }
    location.replace('./index.html');
  });
  const userId = session.user.id;
  const { data: profile } = await supabase.from('player_profiles')
    .select('bio,avatar_path').eq('user_id', userId).maybeSingle();

  if (profile) {
    $('bio').value = profile.bio || '';
    avatarPath = profile.avatar_path || null;
    if (avatarPath) {
      const { data } = await supabase.storage.from('profile-photos').createSignedUrl(avatarPath, 3600);
      if (data?.signedUrl) avatar.src = data.signedUrl;
      else showDefaultAvatar();
    } else showDefaultAvatar();
  } else showDefaultAvatar();

  async function listAccounts() {
    const { data, error } = await supabase.from('player_chess_accounts')
      .select('id,provider,username').order('provider');
    const box = $('accounts');
    box.replaceChildren();
    if (error) {
      $('status').textContent = error.message;
      return;
    }
    for (const account of data || []) {
      const row = document.createElement('div');
      row.className = 'account-row';
      const text = document.createElement('span');
      text.textContent = (account.provider === 'chesscom' ? 'Chess.com' : 'Lichess') + ' · ' + account.username;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'REMOVE';
      remove.addEventListener('click', async () => {
        const { error: deleteError } = await supabase.from('player_chess_accounts').delete().eq('id', account.id);
        if (deleteError) $('status').textContent = deleteError.message;
        else await listAccounts();
      });
      row.append(text, remove);
      box.append(row);
    }
  }
  await listAccounts();

  const saveButton = $('saveProfile');
  $('profileForm').addEventListener('submit', async event => {
    event.preventDefault();
    const originalLabel = saveButton.textContent;
    saveButton.disabled = true;
    saveButton.textContent = 'SAVING…';
    $('status').textContent = 'Saving your profile…';

    try {
      const file = $('avatarFile').files[0];
      let nextPath = avatarPath;
      if (file) {
        if (file.size > 1048576) {
          $('status').textContent = 'Photo is over the 1 MB limit.';
          return;
        }
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        nextPath = userId + '/avatar.' + ext;
        const { error } = await supabase.storage.from('profile-photos')
          .upload(nextPath, file, { upsert: true, contentType: file.type });
        if (error) {
          $('status').textContent = 'Photo upload failed: ' + error.message;
          return;
        }
        const { data } = await supabase.storage.from('profile-photos').createSignedUrl(nextPath, 3600);
        if (data?.signedUrl) avatar.src = data.signedUrl;
      }

      const { error } = await supabase.from('player_profiles').upsert({
        user_id: userId,
        bio: $('bio').value,
        avatar_path: nextPath
      });
      if (error) {
        $('status').textContent = 'Profile could not be saved: ' + error.message;
        return;
      }
      if (avatarPath && avatarPath !== nextPath) {
        await supabase.storage.from('profile-photos').remove([avatarPath]);
      }
      avatarPath = nextPath;
      $('status').textContent = 'Profile saved. A bio is not a chess strategy, but it helps.';
    } catch (error) {
      $('status').textContent = 'Save failed. Check your connection and try again.';
      console.error('Profile save failed:', error);
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = originalLabel;
    }
  });
  if ($('status').textContent === 'Loading your profile…') $('status').textContent = '';
  saveButton.disabled = false;

  $('removeAvatar').addEventListener('click', async () => {
    if (!avatarPath) {
      showDefaultAvatar();
      $('status').textContent = 'The default mugshot is already on duty.';
      return;
    }
    if (!window.confirm('Remove your profile photo and use the default?')) return;
    const oldPath = avatarPath;
    const { error } = await supabase.from('player_profiles')
      .upsert({ user_id: userId, bio: $('bio').value, avatar_path: null });
    if (error) {
      $('status').textContent = error.message;
      return;
    }
    await supabase.storage.from('profile-photos').remove([oldPath]);
    avatarPath = null;
    $('avatarFile').value = '';
    showDefaultAvatar();
    $('status').textContent = 'Photo removed. The default is ready to judge your opening.';
  });

  $('accountForm').addEventListener('submit', async event => {
    event.preventDefault();
    const { error } = await supabase.from('player_chess_accounts').insert({
      user_id: userId,
      provider: $('provider').value,
      username: $('chessUsername').value.trim()
    });
    $('status').textContent = error ? error.message : 'Account saved. Your future self owes you one.';
    if (!error) {
      $('chessUsername').value = '';
      await listAccounts();
    }
  });
}
