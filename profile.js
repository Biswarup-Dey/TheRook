import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient('https://gztecqttasakdareljqa.supabase.co', 'sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const $ = id => document.getElementById(id);
const DEFAULT_AVATAR = 'Assets/Default.jpg';
const avatar = $('avatarPreview');
let avatarPath = null;
const MAX_AVATAR_BYTES = 1024 * 1024;

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The image could not be compressed.')), type, quality);
  });
}

async function compressAvatar(file) {
  if (file.size < MAX_AVATAR_BYTES) return file;

  $('status').textContent = 'Compressing your photo to fit the 1 MB limit…';
  let image;
  let closeImage = () => {};
  let objectUrl = null;
  try {
    if ('createImageBitmap' in window) {
      image = await createImageBitmap(file);
      closeImage = () => image.close();
    } else {
      objectUrl = URL.createObjectURL(file);
      image = new Image();
      image.src = objectUrl;
      await image.decode();
    }

    const longestSide = Math.max(image.width, image.height);
    let scale = Math.min(1, 2048 / longestSide);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('Your browser could not prepare this photo for upload.');

    while (scale >= 0.16) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.9, 0.82, 0.74, 0.66, 0.58, 0.5, 0.42, 0.34]) {
        const blob = await canvasBlob(canvas, 'image/webp', quality);
        if (blob.size < MAX_AVATAR_BYTES) {
          return new File([blob], 'profile-photo.webp', { type: 'image/webp', lastModified: Date.now() });
        }
      }
      scale *= 0.78;
    }
    throw new Error('This image could not be reduced below 1 MB. Try a smaller photo.');
  } finally {
    closeImage();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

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
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
          $('status').textContent = 'Choose a PNG, JPG, or WebP photo.';
          return;
        }
        const uploadFile = await compressAvatar(file);
        const ext = uploadFile.type === 'image/png' ? 'png' : uploadFile.type === 'image/webp' ? 'webp' : 'jpg';
        nextPath = userId + '/avatar.' + ext;
        const { error } = await supabase.storage.from('profile-photos')
          .upload(nextPath, uploadFile, { upsert: true, contentType: uploadFile.type });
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
