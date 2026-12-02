insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-survey', 'foto-survey', true, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

update public.titik_infrastruktur
set foto = 'https://cgwbtnygggqmhbzthfny.supabase.co/storage/v1/object/public/foto-survey/' || kode || '.jpg'
where foto is not null;

select count(*) filter (where foto like 'https://%') as foto_url,
       count(*) filter (where foto is null)          as tanpa_foto
from public.titik_infrastruktur;
