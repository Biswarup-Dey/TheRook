create policy "Authenticated users can view profile photos"
on storage.objects for select to authenticated
using (bucket_id = 'profile-photos');
