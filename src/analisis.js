import 'bootstrap/dist/css/bootstrap.min.css';
import './style.css';
import { ambilAnalisis, ambilBobot, pakaiSupabase } from './lib/data.js';
import { WARNA_KELAS } from './lib/gaya.js';

const props = (fc) => fc.features.map((f) => f.properties);
const [ruas, segmen, terdampak, penerangan, bobot] = await Promise.all([
  ambilAnalisis('prioritas_ruas').then(props),
  ambilAnalisis('prioritas_segmen').then(props),
  ambilAnalisis('pemukiman_terdampak', { radius_m: 50 }).then(props),
  ambilAnalisis('penerangan_ruas', { radius_m: 25 }).then(props),
  ambilBobot(),
]);

const badge = document.getElementById('badge-sumber');
badge.className = pakaiSupabase() ? 'badge text-bg-success' : 'badge text-bg-warning';
badge.textContent = pakaiSupabase() ? 'Data: Supabase' : 'Data: file statis';

const angka = (n, d = 2) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const lencana = (k) => `<span class="badge" style="background:${WARNA_KELAS[k]}">${k}</span>`;
const daftar = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} dan ${arr.at(-1)}`);

const KELAS = ['Tinggi', 'Sedang', 'Rendah'];
document.getElementById('kartu-kelas').innerHTML = KELAS.map((k) => {
  const r = ruas.filter((x) => x.kelas === k);
  const s = segmen.filter((x) => x.kelas === k).length;
  return `<div class="col-md-4"><div class="kartu kartu-kelas h-100" style="border-left-color:${WARNA_KELAS[k]}">
    <div class="small text-secondary">Prioritas ${k}</div>
    <div class="angka">${r.length} ruas</div>
    <div class="small">${r.map((x) => x.nama).join(', ') || '–'}</div>
    <div class="small text-secondary mt-1">${s} dari ${segmen.length} segmen 50 m</div>
  </div></div>`;
}).join('');

document.querySelector('#tabel-prioritas tbody').innerHTML = ruas.map((r, i) => `
  <tr>
    <td>${i + 1}</td>
    <td><strong>${r.nama}</strong> <span class="text-secondary small">${r.kode}</span></td>
    <td class="text-end">${angka(r.panjang_m, 0)}</td>
    <td class="text-end">${r.jumlah_lubang}</td>
    <td class="text-end">${r.jumlah_rusak}</td>
    <td class="text-end">${angka(r.kerusakan_per_100m)}</td>
    <td>${r.kepadatan}</td>
    <td>${r.guna_lahan}</td>
    <td><div class="d-flex align-items-center gap-2"><div class="bar-skor flex-grow-1"><span style="width:${r.skor * 100}%;background:${WARNA_KELAS[r.kelas]}"></span></div>${angka(r.skor)}</div></td>
    <td>${lencana(r.kelas)}</td>
  </tr>`).join('');

const kena = terdampak.filter((p) => p.jumlah_kerusakan > 0).sort((a, b) => b.persen_terdampak - a.persen_terdampak);
document.querySelector('#tabel-terdampak tbody').innerHTML = kena.map((p) => `
  <tr><td>${p.nama}</td><td class="text-end">${p.jumlah_kerusakan}</td><td class="text-end">${p.persen_terdampak}%</td></tr>`).join('');

const gelap = [...penerangan].sort((a, b) => b.persen_gelap - a.persen_gelap);
document.querySelector('#tabel-penerangan tbody').innerHTML = gelap.map((p) => `
  <tr><td>${p.nama}</td><td class="text-end">${angka(p.panjang_gelap_m, 0)}</td><td class="text-end">${p.persen_gelap}%</td></tr>`).join('');

const tinggi = ruas.filter((r) => r.kelas === 'Tinggi');
const segTerparah = segmen.filter((s) => s.kelas === 'Tinggi').slice(0, 4);
const tanpaLampu = gelap.filter((p) => p.persen_gelap === 100);
const kenaBesar = kena.filter((p) => p.persen_terdampak > 50);

document.getElementById('kesimpulan').innerHTML =
  `Dari ${ruas.length} ruas yang disurvey, <strong>${tinggi.length} ruas berprioritas tinggi</strong>: ${daftar(tinggi.map((r) => `${r.nama} (${angka(r.skor)})`))}. ` +
  `${tanpaLampu.length ? `${daftar(tanpaLampu.map((p) => p.nama))} sama sekali tidak terjangkau lampu jalan. ` : ''}` +
  `${kena.length} dari ${terdampak.length} area pemukiman berada dalam radius 50 m dari titik kerusakan.`;

const rekomendasi = [
  `Perbaiki lebih dulu ruas prioritas tinggi: ${daftar(tinggi.map((r) => `${r.nama} (${angka(r.skor)})`))}.`,
  `Mulai dari segmen dengan skor tertinggi: ${daftar(segTerparah.map((s) => `${s.nama_ruas} segmen ${s.urutan} (${s.jumlah_lubang} lubang, ${s.jumlah_rusak} rusak)`))}.`,
];
if (tanpaLampu.length) rekomendasi.push(`Tambah lampu jalan di ${daftar(tanpaLampu.map((p) => `${p.nama} (${angka(p.panjang_gelap_m, 0)} m tanpa penerangan)`))}.`);
if (kenaBesar.length) rekomendasi.push(`Perhatikan akses pemukiman ${daftar(kenaBesar.map((p) => p.nama))} (lebih dari 50% luas berada dekat kerusakan).`);
document.getElementById('rekomendasi').innerHTML = rekomendasi.map((r) => `<li>${r}</li>`).join('');

const CARA_NILAI = {
  kondisi_jalan: '(lubang × 0,558 + jalan rusak × 0,442) per 100 m, dibagi nilai terbesar',
  volume_lalin: 'Kepadatan rendah 0 · sedang 0,5 · tinggi 1',
  tata_guna_lahan: 'Permukiman 1,00 · perdagangan 0,79',
};
document.querySelector('#tabel-bobot tbody').innerHTML =
  bobot.map((b) => `<tr><td>${b.nama}</td><td class="text-end">${angka(b.bobot_jurnal, 3)}</td><td class="text-end"><strong>${angka(b.bobot_dipakai, 3)}</strong></td><td class="small">${CARA_NILAI[b.kode] || ''}</td></tr>`).join('') +
  '<tr class="text-secondary"><td>Kebijakan</td><td class="text-end">0,133</td><td class="text-end">tidak dipakai</td><td class="small">Tidak ada data kebijakan per ruas</td></tr>';
