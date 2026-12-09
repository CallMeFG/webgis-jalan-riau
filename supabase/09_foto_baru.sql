-- =====================================================================
-- 09_foto_baru.sql
-- Mengisi kolom foto untuk 14 titik: P39-P41 (lubang Jl. Haji Guru, sebelumnya tanpa foto)
-- dan P42-P52 (titik survey 9 Desember 2026).
--
-- URUTAN: (1) jalankan 08_revisi_ruas_tanpa_segmen.sql
--         (2) Supabase > Storage > foto-survey > Upload files > pilih 14 file
--             P39.jpg, P40.jpg, P41.jpg, P42.jpg, P43.jpg, P44.jpg, P45.jpg, P46.jpg, P47.jpg, P48.jpg, P49.jpg, P50.jpg, P51.jpg, P52.jpg
--             (ada di folder public/foto pada zip)
--         (3) baru jalankan file ini.
-- =====================================================================
update public.titik_infrastruktur
set foto = 'https://cgwbtnygggqmhbzthfny.supabase.co/storage/v1/object/public/foto-survey/' || kode || '.jpg'
where kode in ('P39', 'P40', 'P41', 'P42', 'P43', 'P44', 'P45', 'P46', 'P47', 'P48', 'P49', 'P50', 'P51', 'P52');

-- Hasil yang diharapkan: foto_url 40, tanpa_foto 0 (26 titik lama + 14 titik ini)
select count(*) filter (where foto like 'https://%') as foto_url,
       count(*) filter (where foto is null)          as tanpa_foto
from public.titik_infrastruktur;
