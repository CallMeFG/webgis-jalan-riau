-- =====================================================================
-- 08_revisi_ruas_tanpa_segmen.sql
-- Revisi dosen: (1) hapus segmen 50 m, klasifikasi prioritas langsung per ruas,
--               (4) semua ruas harus "jalan" (gang dihapus), tambah ruas baru L07 & L08,
--               data survey 9 Desember 2026 (11 titik baru), pemukiman disesuaikan.
--
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file > Run.
-- Prasyarat : 07_gabung_lubang_jalan.sql sudah dijalankan (skrip ini berhenti kalau belum).
-- Seluruh isi dibungkus satu transaksi: kalau ada error, tidak ada yang tersimpan.
-- Kalau muncul error dan editor tetap "terkunci", jalankan:  rollback;
--
-- Yang berubah:
--   1. Tabel segmen_jalan dan fungsi segmen (get/hitung/kerusakan/prioritas_segmen) dihapus
--   2. Ruas gang L02 Gg. Darul Akbar, L04 Gg. Sepakat, L05 Gg. Geliga dihapus
--      beserta 12 titik di gang (P01-P05, P26-P32) dan 6 pemukiman di sekitarnya (A04-A09)
--   3. Ruas L07 Jl. Angkasa dan L08 Jl. Riau Tampan ditambahkan, juga 11 titik baru (P42-P52)
--   4. Fungsi prioritas_ruas ditulis ulang: menghitung langsung per ruas dan mengembalikan
--      jumlah lubang/lampu/halte/rambu, nilai tiap kriteria, skor, dan kelas
--
-- Data yang dihapus disimpan di tabel cadangan_revisi_* (RLS aktif tanpa policy,
-- jadi tidak bisa dibaca publik). Hapus tabelnya setelah yakin: drop table public.cadangan_revisi_titik, ...
--
-- Guna lahan ruas baru: L07 Jl. Angkasa = perdagangan (deretan kedai kopi/rumah makan di
-- sepanjang jalan, tercatat di Google Maps dan sesuai catatan survey); L08 Jl. Riau Tampan =
-- permukiman (tidak ada usaha tercatat di jalan itu, dikelilingi komplek perumahan).
-- Foto titik baru diisi terpisah lewat 09_foto_baru.sql setelah foto diunggah ke Storage.
-- =====================================================================

begin;

do $$
begin
  if exists (select 1 from public.titik_infrastruktur where jenis = 'Jalan rusak') then
    raise exception 'Masih ada titik "Jalan rusak". Jalankan 07_gabung_lubang_jalan.sql terlebih dahulu.';
  end if;
end $$;

-- 1. Cadangan data yang akan dihapus
create table if not exists public.cadangan_revisi_titik as
  select * from public.titik_infrastruktur
  where kode in ('P01','P02','P03','P04','P05','P26','P27','P28','P29','P30','P31','P32');
create table if not exists public.cadangan_revisi_ruas as
  select * from public.ruas_jalan where kode in ('L02','L04','L05');
create table if not exists public.cadangan_revisi_pemukiman as
  select * from public.pemukiman where kode in ('A04','A05','A06','A07','A08','A09');
alter table public.cadangan_revisi_titik      enable row level security;
alter table public.cadangan_revisi_ruas       enable row level security;
alter table public.cadangan_revisi_pemukiman  enable row level security;

-- 2. Hapus segmen (tidak dipakai lagi)
drop function if exists public.prioritas_segmen(text);
drop function if exists public.kerusakan_segmen(double precision);
drop function if exists public.hitung_kerusakan_segmen(double precision);
drop function if exists public.get_segmen_jalan();
drop table if exists public.segmen_jalan;

-- 3. Hapus ruas gang beserta titik dan pemukiman yang bergantung padanya
delete from public.titik_infrastruktur
 where kode in ('P01','P02','P03','P04','P05','P26','P27','P28','P29','P30','P31','P32')
   and ruas_kode in ('L02','L04','L05');
delete from public.pemukiman where kode in ('A04','A05','A06','A07','A08','A09');
update public.pemukiman set ruas_terdekat = 'L03' where kode in ('A01','A02','A03');
update public.pemukiman set ruas_terdekat = 'L06' where kode in ('A10','A11');
delete from public.ruas_jalan where kode in ('L02','L04','L05');

-- 4. Tambah ruas baru (survey 9 Desember 2026; panjang dihitung geodesik)
insert into public.ruas_jalan
  (kode, nama, jenis_jalan, kondisi, lebar_m, kepadatan, pedestrian, drainase, guna_lahan, panjang_m, keterangan, waktu_survey, geom)
values
  ('L07', 'Jl. Angkasa', 'lokal', 'bagus', 6.0, 'tinggi', false, 'buruk', 'perdagangan', 765.7, 'jalan cukup luas, namun sangat ramai mobil lewat dari sana karena banyaknya kafe atau tempat nongkrong sehingga sering kali macet karena mobil yang ingin parkir atau keluar dari parkiran', '2026-12-09T03:24:20+00:00',
   ST_GeomFromText('LINESTRING(101.4259275 0.5350923,101.4258443 0.5345294,101.4256185 0.5330335,101.4255321 0.5324855,101.4254025 0.5312431,101.4254562 0.530456,101.4255649 0.5295792,101.4255222 0.5282174,101.4255197 0.5282157)', 4326)),
  ('L08', 'Jl. Riau Tampan', 'lokal', 'sedang', 5.0, 'rendah', false, 'cukup baik', 'permukiman', 450.1, 'jalan menurun, tidak terlalu banyak orang, dan jalan banyak keretakan sehingga sering kali ada genangan jika hujan, kemudian jalan juga tidak rata dan banyak lubang lurus bekas polisi tidur yang sudah rusak', '2026-12-09T03:23:01+00:00',
   ST_GeomFromText('LINESTRING(101.4276735 0.535128,101.4277143 0.535216,101.427718 0.5365794,101.4277438 0.5380109,101.4279075 0.5391778)', 4326))
on conflict (kode) do update set
  nama = excluded.nama, jenis_jalan = excluded.jenis_jalan, kondisi = excluded.kondisi, lebar_m = excluded.lebar_m,
  kepadatan = excluded.kepadatan, pedestrian = excluded.pedestrian, drainase = excluded.drainase, guna_lahan = excluded.guna_lahan,
  panjang_m = excluded.panjang_m, keterangan = excluded.keterangan, waktu_survey = excluded.waktu_survey, geom = excluded.geom;

-- 5. Tambah titik baru P42-P52 (foto diisi lewat 09_foto_baru.sql)
insert into public.titik_infrastruktur
  (kode, nama, nama_asli, jenis, keterangan, ruas_kode, elevasi_m, waktu_survey, geom)
values
  ('P42', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 11.0, '2026-12-09T10:03:43+00:00', ST_SetSRID(ST_MakePoint(101.4258218, 0.5343737), 4326)),
  ('P43', 'Lubang jalan', 'Jalan Rusak', 'Lubang jalan', null, 'L08', 10.8, '2026-12-09T10:06:06+00:00', ST_SetSRID(ST_MakePoint(101.4277146, 0.5354719), 4326)),
  ('P44', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L08', 8.9, '2026-12-09T10:08:38+00:00', ST_SetSRID(ST_MakePoint(101.4277275, 0.537274), 4326)),
  ('P45', 'Lubang jalan', 'Jalan rusak', 'Lubang jalan', null, 'L08', 9.0, '2026-12-09T10:09:32+00:00', ST_SetSRID(ST_MakePoint(101.4277414, 0.537699), 4326)),
  ('P46', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 11.9, '2026-12-09T10:14:06+00:00', ST_SetSRID(ST_MakePoint(101.4255942, 0.5330733), 4326)),
  ('P47', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 9.5, '2026-12-09T10:15:14+00:00', ST_SetSRID(ST_MakePoint(101.4254143, 0.5315728), 4326)),
  ('P48', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 9.3, '2026-12-09T10:15:43+00:00', ST_SetSRID(ST_MakePoint(101.4254745, 0.5315524), 4326)),
  ('P49', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 11.0, '2026-12-09T10:17:01+00:00', ST_SetSRID(ST_MakePoint(101.42548, 0.5304232), 4326)),
  ('P50', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 8.0, '2026-12-09T10:18:06+00:00', ST_SetSRID(ST_MakePoint(101.4255544, 0.528957), 4326)),
  ('P51', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 9.5, '2026-12-09T10:18:46+00:00', ST_SetSRID(ST_MakePoint(101.4255271, 0.5285446), 4326)),
  ('P52', 'Lampu jalan', 'Lampu Jalan', 'Lampu jalan', null, 'L07', 10.8, '2026-12-09T10:19:56+00:00', ST_SetSRID(ST_MakePoint(101.4255757, 0.5282909), 4326))
on conflict (kode) do nothing;

-- 6. Fungsi analisis baru (tanpa segmen)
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
  -- Spatial query: tiap titik dimasukkan ke satu ruas terdekat, dengan syarat jarak <= 15 m
  titik_ruas as (
    select t.jenis, r.kode as ruas_kode
    from public.titik_infrastruktur t
    cross join lateral (
      select r.kode, r.geom from public.ruas_jalan r
      order by r.geom <-> t.geom
      limit 1
    ) r
    where ST_DWithin(t.geom::geography, r.geom::geography, 15)
  ),
  hitung as (
    select r.kode,
           count(*) filter (where tr.jenis = 'Lubang jalan')::int as jumlah_lubang,
           count(*) filter (where tr.jenis = 'Lampu jalan')::int  as jumlah_lampu,
           count(*) filter (where tr.jenis = 'Halte')::int        as jumlah_halte,
           count(*) filter (where tr.jenis = 'Rambu')::int        as jumlah_rambu
    from public.ruas_jalan r
    left join titik_ruas tr on tr.ruas_kode = r.kode
    group by r.kode
  ),
  dasar as (
    select r.kode, r.nama, r.jenis_jalan, r.lebar_m, r.panjang_m, r.kondisi, r.kepadatan, r.guna_lahan, r.drainase, r.keterangan,
           h.jumlah_lubang, h.jumlah_lampu, h.jumlah_halte, h.jumlah_rambu,
           round(((h.jumlah_lubang * sub.w_lubang) / r.panjang_m * 100)::numeric, 3) as kerusakan_per_100m,
           case r.kepadatan when 'tinggi' then 1 when 'sedang' then 0.5 else 0 end    as nilai_lalin,
           l.nilai as nilai_lahan,
           r.geom
    from public.ruas_jalan r
    join hitung h on h.kode = r.kode
    join lahan l on l.kode = r.guna_lahan
    cross join sub
  ),
  hasil as (
    select d.*, coalesce(d.kerusakan_per_100m / nullif(max(d.kerusakan_per_100m) over (), 0), 0) as nilai_kondisi
    from dasar d
  ),
  berskor as (
    select h.*, round(w.w_kondisi * h.nilai_kondisi + w.w_lalin * h.nilai_lalin + w.w_lahan * h.nilai_lahan, 2) as skor
    from hasil h cross join w
  )
  select json_build_object('type', 'FeatureCollection', 'features',
           coalesce(json_agg(ST_AsGeoJSON(q.*, 'geom', 7)::json order by q.skor desc, q.kode), '[]'::json))
  from (
    select b.kode, b.nama, b.jenis_jalan, b.lebar_m, b.panjang_m, b.kondisi, b.kepadatan, b.guna_lahan, b.drainase, b.keterangan,
           b.jumlah_lubang, b.jumlah_lampu, b.jumlah_halte, b.jumlah_rambu, b.kerusakan_per_100m,
           round(b.nilai_kondisi, 2) as nilai_kondisi, b.nilai_lalin, round(b.nilai_lahan, 2) as nilai_lahan,
           b.skor, public.kelas_prioritas(b.skor) as kelas, b.geom
    from berskor b
  ) q;
$$;

grant execute on function public.prioritas_ruas() to anon, authenticated;

commit;

-- 7. Cek hasil (satu tabel). Hasil yang diharapkan:
--    segmen_jalan_ada = false · titik_lubang_jalan 21 · titik_lampu_jalan 14 · titik_halte 3 · titik_rambu 2
--    ruas_L01 16 lubang · 4 lampu · skor 0.96 · Tinggi      ruas_L03 0 lubang · 1 lampu · skor 0.48 · Sedang
--    ruas_L06  3 lubang · 0 lampu · skor 0.45 · Sedang      ruas_L07 0 lubang · 8 lampu · skor 0.44 · Sedang
--    ruas_L08  2 lubang · 1 lampu · skor 0.36 · Sedang      (L07 dan L08 berubah kalau guna_lahan diganti)
--    pemukiman = 5 · ruas_jalan = 5
select 'segmen_jalan_ada' as cek, (to_regclass('public.segmen_jalan') is not null)::text as hasil
union all
select 'titik_' || replace(lower(jenis), ' ', '_'), count(*)::text from public.titik_infrastruktur group by jenis
union all
select 'jumlah_ruas', count(*)::text from public.ruas_jalan
union all
select 'jumlah_pemukiman', count(*)::text from public.pemukiman
union all
select 'ruas_' || (f->'properties'->>'kode'),
       (f->'properties'->>'jumlah_lubang') || ' lubang · ' || (f->'properties'->>'jumlah_lampu') || ' lampu · skor '
       || (f->'properties'->>'skor') || ' · ' || (f->'properties'->>'kelas')
from json_array_elements(public.prioritas_ruas()->'features') f
order by 1;
