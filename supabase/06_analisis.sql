create table if not exists public.bobot_kriteria (
  kode          text primary key,
  nama          text not null,
  induk         text,
  bobot_jurnal  numeric(5,3) not null,
  dipakai       boolean not null default true,
  catatan       text
);

insert into public.bobot_kriteria (kode, nama, induk, bobot_jurnal, dipakai, catatan) values
  ('kondisi_jalan',   'Kondisi jalan',        null,              0.454, true,  'Dinilai dari titik lubang jalan per 100 m'),
  ('volume_lalin',    'Volume lalu lintas',   null,              0.255, true,  'Dinilai dari atribut kepadatan'),
  ('tata_guna_lahan', 'Tata guna lahan',      null,              0.158, true,  'Dinilai dari guna lahan dominan di sisi ruas'),
  ('kebijakan',       'Kebijakan',            null,              0.133, false, 'Tidak dipakai: tidak ada data kebijakan per ruas'),
  ('lubang',          'Lubang',               'kondisi_jalan',   0.558, true,  'Jenis titik "Lubang jalan" (semua titik kerusakan jalan hasil survey)'),
  ('amblas',          'Amblas',               'kondisi_jalan',   0.352, false, 'Tidak dipakai: survey tidak membedakan jenis kerusakan, semua titik dicatat "Lubang jalan"'),
  ('retak',           'Retak',                'kondisi_jalan',   0.090, false, 'Tidak dipakai: survey tidak membedakan jenis kerusakan, semua titik dicatat "Lubang jalan"'),
  ('permukiman',      'Pembangunan & permukiman', 'tata_guna_lahan', 0.409, true, null),
  ('perdagangan',     'Perdagangan',          'tata_guna_lahan', 0.325, true,  null)
on conflict (kode) do update
  set nama = excluded.nama, induk = excluded.induk, bobot_jurnal = excluded.bobot_jurnal,
      dipakai = excluded.dipakai, catatan = excluded.catatan;

alter table public.bobot_kriteria enable row level security;
drop policy if exists "baca publik" on public.bobot_kriteria;
create policy "baca publik" on public.bobot_kriteria for select to anon, authenticated using (true);

create or replace view public.v_bobot_dipakai
with (security_invoker = true) as
select kode, nama, bobot_jurnal,
       round(bobot_jurnal / sum(bobot_jurnal) over (), 3) as bobot_dipakai
from public.bobot_kriteria
where induk is null and dipakai;

create or replace function public.buffer_lampu(radius_m double precision default 25)
returns json
language sql stable
set search_path = public, extensions
as $$
  select json_build_object('type', 'FeatureCollection', 'features',
           coalesce(json_agg(ST_AsGeoJSON(q.*, 'geom', 7)::json), '[]'::json))
  from (
    select radius_m as radius_m,
           count(*) as jumlah_lampu,
           ST_Union(ST_Buffer(geom::geography, radius_m)::geometry) as geom
    from public.titik_infrastruktur
    where jenis = 'Lampu jalan'
  ) q
  where q.geom is not null;
$$;

create or replace function public.penerangan_ruas(radius_m double precision default 25)
returns json
language sql stable
set search_path = public, extensions
as $$
  with jangkauan as (
    select ST_Union(ST_Buffer(geom::geography, radius_m)::geometry) as g
    from public.titik_infrastruktur
    where jenis = 'Lampu jalan'
  )
  select json_build_object('type', 'FeatureCollection', 'features',
           coalesce(json_agg(ST_AsGeoJSON(q.*, 'geom', 7)::json order by q.kode), '[]'::json))
  from (
    select r.kode, r.nama, r.panjang_m,
           round(ST_Length(d.gelap::geography)::numeric, 1)                                   as panjang_gelap_m,
           round((100 * ST_Length(d.gelap::geography) / ST_Length(r.geom::geography))::numeric) as persen_gelap,
           radius_m                                                                           as radius_m,
           d.gelap                                                                            as geom
    from public.ruas_jalan r
    cross join jangkauan j
    cross join lateral (select coalesce(ST_Difference(r.geom, j.g), r.geom) as gelap) d
  ) q;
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

create or replace function public.kelas_prioritas(skor numeric)
returns text
language sql immutable
as $$
  select case when skor >= 0.66 then 'Tinggi' when skor >= 0.33 then 'Sedang' else 'Rendah' end;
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

grant select on public.v_bobot_dipakai to anon, authenticated;
grant execute on function public.buffer_lampu(double precision)            to anon, authenticated;
grant execute on function public.penerangan_ruas(double precision)         to anon, authenticated;
grant execute on function public.pemukiman_terdampak(double precision)     to anon, authenticated;
grant execute on function public.kelas_prioritas(numeric)                  to anon, authenticated;
grant execute on function public.prioritas_ruas()                          to anon, authenticated;

select * from public.v_bobot_dipakai;

select f->'properties'->>'kode' as ruas, f->'properties'->>'nama' as nama,
       f->'properties'->>'jumlah_lubang' as lubang, f->'properties'->>'jumlah_lampu' as lampu,
       f->'properties'->>'skor' as skor, f->'properties'->>'kelas' as kelas
from json_array_elements(public.prioritas_ruas()->'features') f;
