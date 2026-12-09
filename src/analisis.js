import 'bootstrap/dist/css/bootstrap.min.css';
import './style.css';
import { ambilAnalisis, ambilLayer, ambilBobot, pakaiSupabase } from './lib/data.js';
import { jarakLubangTerdekat } from './lib/jarak.js';
import { WARNA_KELAS } from './lib/gaya.js';

const props = (fc) => fc.features.map((f) => f.properties);
const [ruas, fcTerdampak, penerangan, bobot, fcTitik] = await Promise.all([
  ambilAnalisis('prioritas_ruas').then(props),
  ambilAnalisis('pemukiman_terdampak', { radius_m: 50 }),
  ambilAnalisis('penerangan_ruas', { radius_m: 25 }).then(props),
  ambilBobot(),
  ambilLayer('titik_infrastruktur'),
]);
const terdampak = props(fcTerdampak);
const jarak = jarakLubangTerdekat(fcTerdampak, fcTitik);

const badge = document.getElementById('badge-sumber');
badge.className = pakaiSupabase() ? 'badge text-bg-success' : 'badge text-bg-warning';
badge.textContent = pakaiSupabase() ? 'Data: Supabase' : 'Data: file statis';

const angka = (n, d = 2) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const lencana = (k) => `<span class="badge" style="background:${WARNA_KELAS[k]}">${k}</span>`;
const daftar = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} dan ${arr.at(-1)}`);

const KELAS = ['Tinggi', 'Sedang', 'Rendah'];
document.getElementById('kartu-kelas').innerHTML = KELAS.map((k) => {
  const r = ruas.filter((x) => x.kelas === k);
  return `<div class="col-md-4"><div class="kartu kartu-kelas h-100" style="border-left-color:${WARNA_KELAS[k]}">
    <div class="small text-secondary">Prioritas ${k}</div>
    <div class="angka">${r.length} ruas</div>
    <div class="small">${r.map((x) => x.nama).join(', ') || '–'}</div>
  </div></div>`;
}).join('');

document.querySelector('#tabel-prioritas tbody').innerHTML = ruas.map((r, i) => `
  <tr>
    <td>${i + 1}</td>
    <td><a class="fw-bold text-decoration-none" href="peta.html?ruas=${r.kode}" title="Lihat ${r.nama} di peta">${r.nama}</a> <span class="text-secondary small">${r.kode}</span></td>
    <td class="text-end">${angka(r.panjang_m, 0)}</td>
    <td class="text-end">${r.jumlah_lubang}</td>
    <td class="text-end">${angka(r.kerusakan_per_100m)}</td>
    <td>${r.kepadatan}</td>
    <td>${r.guna_lahan}</td>
    <td><div class="d-flex align-items-center gap-2"><div class="bar-skor flex-grow-1"><span style="width:${r.skor * 100}%;background:${WARNA_KELAS[r.kelas]}"></span></div>${angka(r.skor)}</div></td>
    <td>${lencana(r.kelas)}</td>
  </tr>`).join('');

const kena = terdampak.filter((p) => p.jumlah_kerusakan > 0).sort((a, b) => b.persen_terdampak - a.persen_terdampak);
const urutPemukiman = [...terdampak].sort((a, b) => b.persen_terdampak - a.persen_terdampak || (jarak[a.kode] ?? 1e9) - (jarak[b.kode] ?? 1e9));
document.querySelector('#tabel-terdampak tbody').innerHTML = urutPemukiman.map((p) => `
  <tr>
    <td>${p.nama}</td>
    <td class="text-end">${p.jumlah_kerusakan}</td>
    <td class="text-end">${p.persen_terdampak}%</td>
    <td class="text-end">${jarak[p.kode] == null ? '–' : angka(jarak[p.kode], 0) + ' m'}</td>
  </tr>`).join('');
document.getElementById('catatan-terdampak').textContent = kena.length
  ? 'Titik kerusakan dan luas dihitung dalam radius 50 m dari lubang jalan.'
  : 'Tidak ada pemukiman dalam radius 50 m dari lubang jalan, jadi semua bernilai 0. Lubang terdekat berjarak ' + angka(Math.min(...Object.values(jarak).filter((x) => x != null)), 0) + ' m dari pemukiman.';

const gelap = [...penerangan].sort((a, b) => b.persen_gelap - a.persen_gelap);
document.querySelector('#tabel-penerangan tbody').innerHTML = gelap.map((p) => `
  <tr><td>${p.nama}</td><td class="text-end">${angka(p.panjang_gelap_m, 0)}</td><td class="text-end">${p.persen_gelap}%</td></tr>`).join('');

const tinggi = ruas.filter((r) => r.kelas === 'Tinggi');
const terbanyak = [...ruas].filter((r) => r.jumlah_lubang > 0).sort((a, b) => b.jumlah_lubang - a.jumlah_lubang).slice(0, 3);
const tanpaLampu = gelap.filter((p) => p.persen_gelap === 100);
const kenaBesar = kena.filter((p) => p.persen_terdampak > 50);

document.getElementById('kesimpulan').innerHTML =
  `Dari ${ruas.length} ruas yang disurvey, <strong>${tinggi.length} ruas berprioritas tinggi</strong>: ${daftar(tinggi.map((r) => `${r.nama} (${angka(r.skor)})`))}. ` +
  `${tanpaLampu.length ? `${daftar(tanpaLampu.map((p) => p.nama))} sama sekali tidak terjangkau lampu jalan. ` : ''}` +
  `${kena.length} dari ${terdampak.length} area pemukiman berada dalam radius 50 m dari titik kerusakan.`;

const rekomendasi = [
  `Perbaiki lebih dulu ruas prioritas tinggi: ${daftar(tinggi.map((r) => `${r.nama} (${angka(r.skor)})`))}.`,
  `Tambal lubang lebih dulu di ruas dengan lubang jalan terbanyak: ${daftar(terbanyak.map((r) => `${r.nama} (${r.jumlah_lubang} lubang jalan)`))}.`,
];
if (tanpaLampu.length) rekomendasi.push(`Tambah lampu jalan di ${daftar(tanpaLampu.map((p) => `${p.nama} (${angka(p.panjang_gelap_m, 0)} m tanpa penerangan)`))}.`);
if (kenaBesar.length) rekomendasi.push(`Perhatikan akses pemukiman ${daftar(kenaBesar.map((p) => p.nama))} (lebih dari 50% luas berada dekat kerusakan).`);
document.getElementById('rekomendasi').innerHTML = rekomendasi.map((r) => `<li>${r}</li>`).join('');

const CARA_NILAI = {
  kondisi_jalan: '(jumlah lubang jalan × 0,558) per 100 m, dibagi nilai terbesar',
  volume_lalin: 'Kepadatan rendah 0 · sedang 0,5 · tinggi 1',
  tata_guna_lahan: 'Permukiman 1,00 · perdagangan 0,79',
};
document.querySelector('#tabel-bobot tbody').innerHTML =
  bobot.map((b) => `<tr><td>${b.nama}</td><td class="text-end">${angka(b.bobot_jurnal, 3)}</td><td class="text-end"><strong>${angka(b.bobot_dipakai, 3)}</strong></td><td class="small">${CARA_NILAI[b.kode] || ''}</td></tr>`).join('') +
  '<tr class="text-secondary"><td>Kebijakan</td><td class="text-end">0,133</td><td class="text-end">tidak dipakai</td><td class="small">Tidak ada data kebijakan per ruas</td></tr>';
