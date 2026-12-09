# Bobot Analisis Prioritas Perbaikan Jalan

## Rujukan

Saleh, S. M., Majid, I. A., & Firdasari. (2013). Penerapan Metode Analytical Hierarchy Process dalam Penentuan Prioritas Penanganan Pemeliharaan Jalan di Kota Banda Aceh. *Jurnal Transportasi*, 13(2), 75–84.
Unduh: https://core.ac.uk/download/235703146.pdf

Bobot dalam jurnal diperoleh dengan AHP dari 20 responden (instansi terkait, kantor kecamatan, masyarakat, akademisi), semua rasio konsistensi (CR) < 0,1.

## Bobot dari jurnal

| Kriteria | Bobot jurnal | Sub-kriteria (bobot) |
|---|---|---|
| Kondisi jalan | 0,454 | Lubang 0,558 · Amblas 0,352 · Retak 0,090 |
| Volume lalu lintas | 0,255 | Truk ringan & mobil 0,496 · Truk sedang & berat 0,234 · Bus 0,161 · Sepeda motor 0,109 |
| Tata guna lahan | 0,158 | Pembangunan & permukiman 0,409 · Perdagangan 0,325 · Pusat ekonomi rakyat 0,139 · Pariwisata 0,127 |
| Kebijakan | 0,133 | Bottom-up/Musrenbang 0,647 · Top-down 0,257 · Lainnya 0,096 |

## Penyesuaian untuk proyek ini

Kriteria **kebijakan** tidak dipakai karena tidak ada data kebijakan per ruas. Tiga kriteria lain dinormalisasi ulang supaya totalnya 1 (dibagi 0,867):

| Kriteria | Bobot dipakai | Data dari survey | Cara memberi nilai (0–1) |
|---|---|---|---|
| Kondisi jalan | **0,524** | Titik lubang jalan per ruas | Kerusakan berbobot per 100 m = (lubang jalan × 0,558) / panjang × 100, lalu dibagi nilai terbesar. Sub-kriteria amblas (0,352) dan retak (0,090) tidak dipakai karena survey tidak membedakan jenis kerusakan |
| Volume lalu lintas | **0,294** | Atribut `kepadatan` | rendah 0 · sedang 0,5 · tinggi 1 |
| Tata guna lahan | **0,182** | Guna lahan dominan di sisi ruas | permukiman 1,00 (0,409/0,409) · perdagangan 0,79 (0,325/0,409) |

Skor prioritas = 0,524 × kondisi + 0,294 × lalu lintas + 0,182 × tata guna lahan.
Kelas: **Tinggi** ≥ 0,66 · **Sedang** 0,33 – < 0,66 · **Rendah** < 0,33.

Guna lahan per ruas (perlu dikonfirmasi kelompok): L01 Jl. Riau = perdagangan (ruko); L03 Jl. Mutiara, L06 Jl. Haji Guru, L08 Jl. Riau Tampan = permukiman; **L07 Jl. Angkasa = perdagangan** karena deretan kedai kopi dan rumah makan di sepanjang jalan (Google Maps dan catatan survey). L08 dikategorikan permukiman karena tidak ada usaha tercatat dan sekitarnya komplek perumahan. Skor dihitung langsung per ruas, tanpa segmen.

## Hasil sementara (data survey Oktober dan Desember 2026, 5 ruas jalan tanpa segmen)

| Ruas | Lubang jalan | Kerusakan /100 m | Kepadatan | Guna lahan | Skor | Kelas |
|---|---|---|---|---|---|---|
| L01 Jl. Riau | 16 | 0,72 | tinggi | perdagangan | 0,96 | Tinggi |
| L03 Jl. Mutiara | 0 | 0,00 | tinggi | permukiman | 0,48 | Sedang |
| L06 Jl. Haji Guru | 3 | 0,17 | sedang | permukiman | 0,45 | Sedang |
| L07 Jl. Angkasa | 0 | 0,00 | tinggi | perdagangan | 0,44 | Sedang |
| L08 Jl. Riau Tampan | 2 | 0,25 | rendah | permukiman | 0,36 | Sedang |

Catatan: tidak ada ruas berkelas Rendah. Jl. Angkasa tanpa lubang karena baru ditambal pemerintah; Jl. Riau Tampan hanya 2 lubang terekam karena batas jumlah titik survey (data yang ada dipakai apa adanya). Skor L07 akan menjadi 0,48 bila guna lahannya dinilai permukiman, tetap kelas Sedang. Skor L03 dan L07 tidak nol walau tanpa lubang yang tercatat, karena lalu lintas tinggi dan guna lahan ikut dihitung.

## Analisis pendukung (tidak masuk skor)

Penerangan dan drainase tidak ada di jurnal, jadi tidak ikut skor. Keduanya tetap disajikan sebagai analisis terpisah:
- **Buffer lampu jalan** (radius 25 m): persen panjang ruas di luar jangkauan lampu → rekomendasi penambahan lampu.
- **Drainase**: ditampilkan di popup ruas dan dibahas di BAB 4 sebagai penyebab kerusakan (2 titik lubang jalan tercatat akibat drainase).
