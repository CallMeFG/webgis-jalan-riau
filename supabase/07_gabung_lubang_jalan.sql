-- =====================================================================
-- 07_gabung_lubang_jalan.sql
-- Menggabungkan jenis titik "Jalan rusak" ke "Lubang jalan".
-- Keduanya satu variabel yang sama; perbedaan nama hanya salah penamaan saat survey.
--
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file > Run.
-- Seluruh isi dibungkus satu transaksi: kalau ada error, tidak ada yang tersimpan.
-- Kalau muncul error dan editor tetap "terkunci", jalankan:  rollback;
--
-- Yang berubah:
--   1. 10 titik "Jalan rusak" (P16, P19-P23, P25, P29, P31, P32) menjadi "Lubang jalan"
--   2. Aturan (constraint) jenis: nilai "Jalan rusak" tidak diizinkan lagi
--   3. bobot_kriteria: sub-kriteria amblas & retak dinonaktifkan (bobot jurnal tetap tersimpan)
--   4. Fungsi analisis: kolom jumlah_rusak dihapus, semua titik berbobot lubang (0,558)
--
-- Cara membatalkan data (fungsi dan constraint kembalikan dari versi lama 06_analisis.sql di git):
--   update public.titik_infrastruktur t set jenis = 'Jalan rusak', nama = c.nama
--   from public.cadangan_jalan_rusak c where c.kode = t.kode;
-- =====================================================================

begin;

-- 1. Cadangan 10 titik yang akan diubah (RLS aktif tanpa policy, jadi tidak bisa dibaca publik)
create table if not exists public.cadangan_jalan_rusak as
  select kode, nama, jenis, keterangan from public.titik_infrastruktur where jenis = 'Jalan rusak';
alter table public.cadangan_jalan_rusak enable row level security;

-- 2. Data: ubah jenis dan nama ("Jalan rusak 10" -> "Lubang jalan 10"); nama_asli tidak diubah
alter table public.titik_infrastruktur drop constraint if exists titik_infrastruktur_jenis_check;

update public.titik_infrastruktur
set jenis = 'Lubang jalan',
    nama  = regexp_replace(nama, '^Jalan rusak', 'Lubang jalan')
where jenis = 'Jalan rusak';

alter table public.titik_infrastruktur
  add constraint titik_infrastruktur_jenis_check
  check (jenis in ('Lubang jalan', 'Lampu jalan', 'Halte', 'Rambu'));

-- 3. Bobot: kondisi jalan kini hanya dinilai dari titik lubang jalan
update public.bobot_kriteria set catatan = 'Dinilai dari titik lubang jalan per 100 m' where kode = 'kondisi_jalan';
update public.bobot_kriteria set catatan = 'Jenis titik "Lubang jalan" (semua titik kerusakan jalan hasil survey)' where kode = 'lubang';
update public.bobot_kriteria
set dipakai = false,
    catatan = 'Tidak dipakai: survey tidak membedakan jenis kerusakan, semua titik dicatat "Lubang jalan"'
where kode in ('amblas', 'retak');

-- 4. Fungsi analisis
-- Tipe kembalian berubah (kolom jumlah_rusak dihapus), jadi fungsi lama harus di-drop dulu
drop function if exists public.hitung_kerusakan_segmen(double precision);

create or replace function public.hitung_kerusakan_segmen(radius_m double precision default 15)
returns table (
  id integer, ruas_kode text, urutan integer, panjang_m numeric,
  jumlah_lubang integer, kerusakan_per_100m numeric,
  geom extensions.geometry
)
language sql stable
set search_path = public, extensions
as $$
  with sub as (
    select max(bobot_jurnal) filter (where kode = 'lubang') as w_lubang
    from public.bobot_kriteria
  ),
  titik_segmen as (
    select s.id as segmen_id
    from public.titik_infrastruktur t
    cross join lateral (
      select s.id, s.geom from public.segmen_jalan s
      order by s.geom <-> t.geom
      limit 1
    ) s
    where t.jenis = 'Lubang jalan'
      and ST_DWithin(t.geom::geography, s.geom::geography, radius_m)
  )
  select s.id, s.ruas_kode, s.urutan, s.panjang_m,
         count(ts.segmen_id)::int                                                  as jumlah_lubang,
         round((count(ts.segmen_id) * sub.w_lubang / s.panjang_m * 100)::numeric, 3) as kerusakan_per_100m,
         s.geom
  from public.segmen_jalan s
  cross join sub
  left join titik_segmen ts on ts.segmen_id = s.id
  group by s.id, s.ruas_kode, s.urutan, s.panjang_m, s.geom, sub.w_lubang;
$$;

create or replace function public.pemukiman_terdampak(radius_m double precision default 50)
returns json
language sql stable
set search_path = public, extensions
as $$
  with zona as (
    select ST_Union(ST_Buffer(geom::geography, radius_m)::geometry) as g
    from public.titik_infrastruktur
    where jenis = 'Lubang jalan'
  )
  select json_build_object('type', 'FeatureCollection', 'features',
           coalesce(json_agg(ST_AsGeoJSON(q.*, 'geom', 7)::json order by q.jumlah_kerusakan desc, q.kode), '[]'::json))
  from (
    select p.kode, p.nama, p.luas_m2,
           (select count(*) from public.titik_infrastruktur t
             where t.jenis = 'Lubang jalan'
               and ST_DWithin(t.geom::geography, p.geom::geography, radius_m))::int       as jumlah_kerusakan,
           round(coalesce(ST_Area(ST_Intersection(p.geom, z.g)::geography), 0)::numeric, 1) as luas_terdampak_m2,
           round((100 * coalesce(ST_Area(ST_Intersection(p.geom, z.g)::geography), 0) / p.luas_m2)::numeric) as persen_terdampak,
           radius_m as radius_m,
           p.geom
    from public.pemukiman p
    cross join zona z
  ) q;
$$;

create or replace function public.prioritas_segmen(filter_kelas text default null)
returns json
language sql stable
set search_path = public, extensions
as $$
  with w as (
    select max(bobot_dipakai) filter (where kode = 'kondisi_jalan')   as w_kondisi,
           max(bobot_dipakai) filter (where kode = 'volume_lalin')    as w_lalin,
           max(bobot_dipakai) filter (where kode = 'tata_guna_lahan') as w_lahan
    from public.v_bobot_dipakai
  ),
  lahan as (
    select kode, bobot_jurnal / (select bobot_jurnal from public.bobot_kriteria where kode = 'permukiman') as nilai
    from public.bobot_kriteria where induk = 'tata_guna_lahan'
  ),
  k as (select * from public.hitung_kerusakan_segmen(15)),
  dasar as (
    select k.id, k.ruas_kode, r.nama as nama_ruas, k.urutan, k.panjang_m,
           k.jumlah_lubang, k.kerusakan_per_100m,
           coalesce(k.kerusakan_per_100m / nullif(max(k.kerusakan_per_100m) over (), 0), 0) as nilai_kondisi,
           case r.kepadatan when 'tinggi' then 1 when 'sedang' then 0.5 else 0 end          as nilai_lalin,
           l.nilai                                                                          as nilai_lahan,
           k.geom
    from k
    join public.ruas_jalan r on r.kode = k.ruas_kode
    join lahan l on l.kode = r.guna_lahan
  ),
  hasil as (
    select d.*, round(w.w_kondisi * d.nilai_kondisi + w.w_lalin * d.nilai_lalin + w.w_lahan * d.nilai_lahan, 2) as skor
    from dasar d cross join w
  )
  select json_build_object('type', 'FeatureCollection', 'features',
           coalesce(json_agg(ST_AsGeoJSON(q.*, 'geom', 7)::json order by q.skor desc, q.ruas_kode, q.urutan), '[]'::json))
  from (
    select h.id, h.ruas_kode, h.nama_ruas, h.urutan, h.panjang_m, h.jumlah_lubang,
           h.kerusakan_per_100m, round(h.nilai_kondisi, 2) as nilai_kondisi, h.nilai_lalin,
           round(h.nilai_lahan, 2) as nilai_lahan, h.skor, public.kelas_prioritas(h.skor) as kelas, h.geom
    from hasil h
  ) q
  where filter_kelas is null or q.kelas = filter_kelas;
$$;

create or replace function public.prioritas_ruas()
returns json
language sql stable
set search_path = public, extensions
as $$
  with w as (
    select max(bobot_dipakai) filter (where kode = 'kondisi_jalan')   as w_kondisi,
           max(bobot_dipakai) filter (where kode = 'volume_lalin')    as w_lalin,
           max(bobot_dipakai) filter (where kode = 'tata_guna_lahan') as w_lahan
    from public.v_bobot_dipakai
  ),
  sub as (
    select max(bobot_jurnal) filter (where kode = 'lubang') as w_lubang
    from public.bobot_kriteria
  ),
  lahan as (
    select kode, bobot_jurnal / (select bobot_jurnal from public.bobot_kriteria where kode = 'permukiman') as nilai
    from public.bobot_kriteria where induk = 'tata_guna_lahan'
  ),
  k as (
    select ruas_kode, sum(jumlah_lubang)::int as jumlah_lubang
    from public.hitung_kerusakan_segmen(15)
    group by ruas_kode
  ),
  dasar as (
    select r.kode, r.nama, r.panjang_m, r.kepadatan, r.guna_lahan, r.drainase,
           k.jumlah_lubang,
           round(((k.jumlah_lubang * sub.w_lubang) / r.panjang_m * 100)::numeric, 3) as kerusakan_per_100m,
           case r.kepadatan when 'tinggi' then 1 when 'sedang' then 0.5 else 0 end as nilai_lalin,
           l.nilai as nilai_lahan,
           r.geom
    from public.ruas_jalan r
    join k on k.ruas_kode = r.kode
    join lahan l on l.kode = r.guna_lahan
    cross join sub
  ),
  hasil as (
    select d.*,
           coalesce(d.kerusakan_per_100m / nullif(max(d.kerusakan_per_100m) over (), 0), 0) as nilai_kondisi
    from dasar d
  )
  select json_build_object('type', 'FeatureCollection', 'features',
           coalesce(json_agg(ST_AsGeoJSON(q.*, 'geom', 7)::json order by q.skor desc), '[]'::json))
  from (
    select h.kode, h.nama, h.panjang_m, h.kepadatan, h.guna_lahan, h.drainase,
           h.jumlah_lubang, h.kerusakan_per_100m,
           round(h.nilai_kondisi, 2) as nilai_kondisi, h.nilai_lalin, round(h.nilai_lahan, 2) as nilai_lahan,
           round(w.w_kondisi * h.nilai_kondisi + w.w_lalin * h.nilai_lalin + w.w_lahan * h.nilai_lahan, 2) as skor,
           public.kelas_prioritas(round(w.w_kondisi * h.nilai_kondisi + w.w_lalin * h.nilai_lalin + w.w_lahan * h.nilai_lahan, 2)) as kelas,
           h.geom
    from hasil h cross join w
  ) q;
$$;

grant execute on function public.hitung_kerusakan_segmen(double precision) to anon, authenticated;
grant execute on function public.pemukiman_terdampak(double precision)     to anon, authenticated;
grant execute on function public.prioritas_segmen(text)                    to anon, authenticated;
grant execute on function public.prioritas_ruas()                          to anon, authenticated;

commit;

-- 5. Cek hasil (satu tabel). Hasil yang diharapkan:
--    ruas_L01  16 lubang jalan · skor 0.96 · Tinggi
--    ruas_L02   3 lubang jalan · skor 0.79 · Tinggi
--    ruas_L03   0 lubang jalan · skor 0.48 · Sedang
--    ruas_L04   3 lubang jalan · skor 0.78 · Tinggi
--    ruas_L05   0 lubang jalan · skor 0.18 · Rendah
--    ruas_L06   3 lubang jalan · skor 0.45 · Sedang
--    titik_jalan_rusak_tersisa = 0 · titik_lubang_jalan = 25
select 'titik_lubang_jalan' as cek, count(*)::text as hasil
from public.titik_infrastruktur where jenis = 'Lubang jalan'
union all
select 'titik_jalan_rusak_tersisa', count(*)::text
from public.titik_infrastruktur where jenis = 'Jalan rusak'
union all
select 'ruas_' || (f->'properties'->>'kode'),
       (f->'properties'->>'jumlah_lubang') || ' lubang jalan · skor ' || (f->'properties'->>'skor') || ' · ' || (f->'properties'->>'kelas')
from json_array_elements(public.prioritas_ruas()->'features') f
order by 1;
