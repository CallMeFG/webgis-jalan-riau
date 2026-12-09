# Kamus Data — WebGIS Jalan Riau

Sumber: survey lapangan Avenza Maps, 1 dan 8 Oktober 2026 serta 9 Desember 2026 (data tambahan dari revisi), Kawasan Jalan Riau, Kota Pekanbaru.
Sistem koordinat: WGS 84 (EPSG:4326), longitude–latitude. Peta web menampilkan dalam Web Mercator (EPSG:3857).
Panjang dan luas dihitung geodesik (elipsoid WGS 84), dalam meter dan meter persegi.

## 1. Titik Infrastruktur (`titik_infrastruktur`)

Geometri: **Point** · Jumlah: **40 titik** · Berfoto: 40

| Kolom | Tipe | Keterangan | Nilai yang diizinkan / contoh |
|---|---|---|---|
| `kode` | teks | ID unik, urut waktu survey (kode titik yang dihapus tidak dipakai lagi, jadi ada loncatan) | `P06` – `P52` |
| `nama` | teks | Nama titik (ejaan dirapikan) | `Lubang jalan 4`, `Halte 1` |
| `nama_asli` | teks | Nama asli di Avenza | `Lobang jalan 4`, `Jala rusa 17` |
| `jenis` | teks (kategori) | Jenis infrastruktur | `Lubang jalan`, `Lampu jalan`, `Halte`, `Rambu` |
| `keterangan` | teks, boleh kosong | Catatan tambahan | `Kerusakan akibat drainase/genangan`, `Lampu lalu lintas`, `Lampu lalu lintas tidak berfungsi` |
| `ruas_kode` | teks | Ruas jalan terdekat (≤ 15 m) | `L01`, `L03`, `L06`, `L07`, `L08` |
| `elevasi_m` | desimal | Ketinggian dari GPS HP | 8,0 – 13,5 |
| `waktu_survey` | tanggal-waktu (WIB) | Waktu titik direkam | `2026-10-01T09:33:37+07:00` |
| `foto` | teks, boleh kosong | Path foto (lebar maks. 1280 px) | `foto/P06.jpg`; semua titik berfoto |

Rekap: lubang jalan 21 · lampu jalan 14 · halte 3 · rambu 2.
Per ruas: Jl. Riau 25 titik · Jl. Angkasa 8 · Jl. Haji Guru 3 · Jl. Riau Tampan 3 · Jl. Mutiara 1.

## 2. Ruas Jalan (`ruas_jalan`)

Geometri: **LineString** · Jumlah: **5 ruas** · Total panjang ±3,7 km (semua berstatus jalan, tidak ada gang)

| Kolom | Tipe | Keterangan | Nilai yang diizinkan / contoh |
|---|---|---|---|
| `kode` | teks | ID unik (L02, L04, L05 = gang, dihapus) | `L01`, `L03`, `L06`, `L07`, `L08` |
| `nama` | teks | Nama jalan | `Jl. Riau`, `Jl. Mutiara`, `Jl. Haji Guru`, `Jl. Angkasa`, `Jl. Riau Tampan` |
| `jenis_jalan` | teks (kategori) | Fungsi jalan | `kolektor`, `lokal`, `lingkungan` |
| `kondisi` | teks (kategori) | Penilaian visual saat survey | `bagus`, `sedang`, `rusak` |
| `lebar_m` | desimal | Lebar jalan | 5 – 10 |
| `kepadatan` | teks (kategori) | Kepadatan lalu lintas (pengamatan) | `rendah`, `sedang`, `tinggi` |
| `pedestrian` | boolean | Ada trotoar/jalur pejalan kaki | `true` / `false` (semua `false`) |
| `drainase` | teks (kategori) | Kondisi drainase | `baik`, `cukup baik`, `buruk`, `tidak ada` |
| `guna_lahan` | teks (kategori) | Guna lahan dominan di sisi ruas (dipakai di analisis). L07 = perdagangan, L08 = permukiman (dasar penentuan ada di butir 14) | `permukiman`, `perdagangan` |
| `panjang_m` | desimal | Panjang ruas hasil hitung | 315,4 – 1.234,3 |
| `keterangan` | teks | Catatan surveyor | bebas |
| `waktu_survey` | tanggal-waktu (WIB) | Waktu ruas direkam | `2026-10-08T11:29:41+07:00`; 2 ruas terbaru `2026-12-09` |

## 3. Pemukiman (`pemukiman`)

Geometri: **Polygon** · Jumlah: **5 area**

| Kolom | Tipe | Keterangan | Nilai yang diizinkan / contoh |
|---|---|---|---|
| `kode` | teks | ID unik (A04–A09 dihapus karena ada di sekitar gang) | `A01`, `A02`, `A03`, `A10`, `A11` |
| `nama` | teks | Nama kawasan pemukiman | `Mutiara Indah 2`, `Mutiara Indah`, `Marbung 1` |
| `luas_m2` | desimal | Luas hasil hitung | 2.508,4 – 5.660,1 |
| `ruas_terdekat` | teks | Ruas terdekat (≤ 50 m) | `L03`, `L06` |
| `waktu_survey` | tanggal-waktu (WIB) | Waktu area direkam | `2026-10-08T15:52:09+07:00` |

## 4. Pembersihan data yang dilakukan

1. Titik percobaan "Lobang 1" dan "Tanda tempat 1" dibuang.
2. Ejaan nama dirapikan ("Lobang" → "Lubang", "Jala rusa 17" → "Lubang jalan 17"); nama asli disimpan di `nama_asli`.
3. Kode ruas diseragamkan menjadi huruf besar (`l01` → `L01`); lebar diubah dari teks ("10 meter") menjadi angka.
4. Titik ganda berturut-turut pada garis dan polygon dihapus; polygon A03 diperbaiki karena tidak valid.
5. Panjang dan luas dihitung ulang dari geometri agar satu sumber.
6. Foto diambil dari ekspor KMZ Avenza, diputar sesuai EXIF, diperkecil ke maks. 1280 px, dan dinamai sesuai `kode` titik.
7. Dua titik "Rambu" berupa lampu lalu lintas, tetap dikategorikan Rambu (berbeda dari lampu jalan).
8. Keterangan Jl. Mutiara menyebut "banyak lubang", tetapi tidak ada titik lubang yang terekam di ruas ini (batas jumlah titik survey). Dicatat sebagai batasan.
9. Jenis "Jalan rusak" (10 titik) digabung ke "Lubang jalan" karena keduanya satu variabel yang sama; perbedaan nama hanya salah penamaan saat survey. Nama titik ikut disesuaikan ("Jalan rusak 10" → "Lubang jalan 10"), `nama_asli` tidak diubah. Akibatnya nomor pada nama bisa kembar (mis. P14 dan P16 sama-sama "Lubang jalan 10"); gunakan `kode` sebagai pembeda.
10. **Revisi dosen, 9 Des 2026 (data Avenza baru).** Tabel `segmen_jalan` dan semua perhitungan per segmen dibuang; klasifikasi prioritas kini langsung per ruas. Semua ruas harus berstatus jalan, jadi tiga gang dihapus (L02 Gg. Darul Akbar, L04 Gg. Sepakat, L05 Gg. Geliga) beserta 12 titik di gang (P01–P05, P26–P32) dan 6 pemukiman di sekitarnya (A04–A09). Karena itu jumlah ruas sekarang 5, sama dengan batas minimal yang ditetapkan.
11. Dua ruas jalan baru dari data Avenza teman: L07 Jl. Angkasa dan L08 Jl. Riau Tampan, serta 11 titik baru (P42–P52). Titik uji "Lobang 1" dan "Tanda tempat 1" dibuang. Nama ruas diseragamkan, lebar diubah menjadi angka, kesalahan ketik diperbaiki, titik ganda pada garis dihapus, dan waktu disimpan dalam UTC. Nama titik "Jalan Rusak" / "Jalan rusak" otomatis menjadi "Lubang jalan" (nama asli tetap di `nama_asli`).
12. Tiga lubang Jl. Haji Guru (P39–P41) kini punya foto dari ekspor KMZ yang baru, sehingga seluruh 40 titik berfoto.
13. Keterangan Jl. Riau Tampan menyebut banyak lubang bekas polisi tidur yang rusak, tetapi baru 2 lubang jalan yang terekam karena jumlah titik survey sudah melampaui batas minimal proyek. Analisis memakai data yang ada; dicatat sebagai batasan, sama seperti Jl. Mutiara. Jl. Angkasa tercatat 0 lubang karena baru ditambal pemerintah beberapa waktu sebelum survey 9 Desember 2026.
14. Guna lahan L07 dan L08 ditentukan dari pengamatan lapangan dan Google Maps (pencarian tempat, 9 Des 2026): Jl. Angkasa memiliki setidaknya delapan kedai kopi/rumah makan di sepanjang jalan (No. 1C, 15C, 28H, 36, 39, 41, 51, dan Rich's Coffee), sehingga dikategorikan perdagangan walau ada beberapa komplek rumah di sisinya. Pada Jl. Riau Tampan tidak ada usaha tercatat dan sekitarnya berupa komplek perumahan, sehingga dikategorikan permukiman. Data Google tidak lengkap, jadi ini penilaian dominan, bukan sensus. Tidak ada polygon pemukiman baru yang ditambahkan.
