# Supabase

Project: `webgis-jalan-riau` · Region: Southeast Asia (Singapore) · Database: `postgres`

## Urutan menjalankan (SQL Editor > New query > tempel > Run)

| File | Isi | Hasil yang diharapkan |
|---|---|---|
| `01_tabel.sql` | Aktifkan PostGIS, buat tabel `ruas_jalan`, `titik_infrastruktur`, `pemukiman`, (`segmen_jalan`, kini dihapus oleh `08`), indeks spasial, izin baca publik | "Success. No rows returned" (NOTICE "policy does not exist, skipping" itu normal) |
| `02_data.sql` | Isi data survey dari `public/data/*.geojson` | Tabel cek (data awal): ruas_jalan 6, titik_infrastruktur 41, pemukiman 11. Angka akhir setelah `08`: 5, 40, 5 |
| `03_fungsi_layer.sql` | Fungsi RPC `get_ruas_jalan`, `get_titik_infrastruktur`, `get_pemukiman` | "Success. No rows returned" |

Ketiga file aman dijalankan ulang. `02_data.sql` menghapus data lama dulu sebelum mengisi.

Uji cepat setelah semuanya jalan:

```sql
select json_array_length(get_titik_infrastruktur()->'features');  -- 40 (setelah 08)
```

## Menyambungkan website

1. Supabase: Project Settings > API (atau API Keys). Salin **Project URL** dan **anon / publishable key**.
2. Isi file `.env` di root proyek:
   ```
   VITE_DATA_MODE=supabase
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=kunci-anon-atau-publishable
   ```
3. Jalankan ulang `npm run dev`. Kalau Supabase gagal, website otomatis kembali memakai file GeoJSON.

Jangan pernah menaruh **service_role / secret key** di `.env` website atau di GitHub.

## Foto dan migrasi (langkah 11–12, revisi)

| File | Isi | Hasil yang diharapkan |
|---|---|---|
| `04_foto_storage.sql` Tahap A | Buat bucket publik `foto-survey` | "Success" |
| (dashboard) | Storage > `foto-survey` > Upload files > pilih 38 file di `public/foto` | 38 file P01.jpg … P41.jpg |
| `04_foto_storage.sql` Tahap B | Ubah kolom `foto` jadi URL Supabase | Cek: foto_url 38, tanpa_foto 3 |
| `07_gabung_lubang_jalan.sql` | Gabungkan jenis "Jalan rusak" ke "Lubang jalan" di database yang sudah berjalan (data, constraint, bobot, fungsi analisis). Jalankan **setelah** `06` | Tabel cek di akhir: titik_lubang_jalan 25, titik_jalan_rusak_tersisa 0 |
| `08_revisi_ruas_tanpa_segmen.sql` | **Revisi dosen.** Hapus segmen, hapus 3 ruas gang (+12 titik, 6 pemukiman), tambah ruas L07 & L08 dan 11 titik baru (P42–P52), ganti fungsi `prioritas_ruas`. Satu transaksi, data yang dihapus dicadangkan. Jalankan **setelah** `07` | Tabel cek di akhir: titik 40 (lubang 21 · lampu 14 · halte 3 · rambu 2), ruas 5, pemukiman 5, segmen_jalan_ada false, skor L01 0,96 |
| (dashboard) | Storage > `foto-survey` > Upload files > pilih 14 file P39…P52.jpg (folder `public/foto`) | 14 file baru |
| `09_foto_baru.sql` | Isi URL foto untuk P39–P52. Jalankan setelah foto diunggah | foto_url 40, tanpa_foto 0 |

`05_segmen.sql` sudah tidak dipakai (segmen dihapus pada revisi), jadi dibuang dari repo. Untuk membangun database dari nol: jalankan `01`–`04`, lalu `06`, lalu `07`, lalu `08` dan `09`.

## Analisis spasial (langkah 19–22, revisi) — `06_analisis.sql`

Jalankan seluruh isi file sekaligus. Hasil cek di akhir: bobot dipakai 0,524 / 0,294 / 0,182. File ini sudah versi terbaru (tanpa segmen, tanpa jenis "Jalan rusak"); skor ruas yang benar setelah `08`: L01 0,96 · L03 0,48 · L06 0,45 · L07 0,44 · L08 0,36. Untuk database yang sudah berjalan, pakai `07` lalu `08`.

| Fungsi RPC | Jenis analisis | Parameter (bawaan) | Isi hasil |
|---|---|---|---|
| `buffer_lampu` | Buffer | `radius_m` (25) | 1 polygon gabungan jangkauan 14 lampu |
| `penerangan_ruas` | Buffer + overlay (difference) | `radius_m` (25) | Bagian tiap ruas di luar jangkauan lampu, `persen_gelap` |
| `pemukiman_terdampak` | Buffer + overlay (intersect) | `radius_m` (50) | 5 pemukiman + jumlah kerusakan + persen luas terdampak |
| `prioritas_ruas` | Spatial query (titik → ruas ≤ 15 m) + weighted scoring | – | 5 ruas + jumlah lubang/lampu/halte/rambu + nilai tiap kriteria + skor + kelas, langsung per ruas |

Tabel `bobot_kriteria` dan view `v_bobot_dipakai` menyimpan bobot dari Saleh dkk. (2013), jadi angka bobot bisa ditunjukkan langsung dari database.
