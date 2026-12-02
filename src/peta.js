// ===============================================================
// Halaman Peta — OpenLayers
// Struktur mengikuti modul P10/P12: VectorLayer + VectorSource +
// GeoJSON, popup lewat Overlay, checkbox untuk visibilitas layer.
// ===============================================================
import 'bootstrap/dist/css/bootstrap.min.css';
import 'ol/ol.css';
import './style.css';

import { Map, View } from 'ol';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import HeatmapLayer from 'ol/layer/Heatmap';
import OSM from 'ol/source/OSM';
import XYZ from 'ol/source/XYZ';
import VectorSource from 'ol/source/Vector';
import GeoJSON from 'ol/format/GeoJSON.js';
import Overlay from 'ol/Overlay.js';
import Control from 'ol/control/Control.js';
import { fromLonLat } from 'ol/proj.js';

import { ambilLayer, ambilAnalisis, pakaiSupabase, MODE } from './lib/data.js';
import {
  FILTER, IKON, WARNA_KONDISI, WARNA_KELAS, KELAS_TERDAMPAK, TEBAL_KEPADATAN,
  gayaTitik, gayaRuas, gayaSegmen, gayaPemukiman, gayaTerdampak, gayaBufferLampu, gayaGelap, gayaSorot,
} from './lib/gaya.js';

const format = new GeoJSON({ featureProjection: 'EPSG:3857' });
const JENIS_KERUSAKAN = ['Lubang jalan', 'Jalan rusak'];

// ---------------------------------------------------------------
// 1. Basemap: OSM dan citra satelit Esri
// ---------------------------------------------------------------
const osm = new TileLayer({ source: new OSM(), properties: { basemap: 'osm' } });
const satelit = new TileLayer({
  visible: false,
  properties: { basemap: 'satelit' },
  source: new XYZ({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attributions: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  }),
});

// ---------------------------------------------------------------
// 2. Layer data (urutan bawah → atas)
// ---------------------------------------------------------------
function buatLayer(nama, style, visible = true) {
  return new VectorLayer({ source: new VectorSource(), style, visible, properties: { nama } });
}

const pemukiman = buatLayer('pemukiman', gayaPemukiman);
const terdampak = buatLayer('pemukiman_terdampak', gayaTerdampak, false);
const bufferLampu = buatLayer('buffer_lampu', gayaBufferLampu);
const ruas = buatLayer('ruas_jalan', gayaRuas, false);
const segmen = buatLayer('prioritas_segmen', gayaSegmen);
const gelap = buatLayer('penerangan_ruas', gayaGelap, false);
const titik = buatLayer('titik_infrastruktur', gayaTitik);

// Heatmap (density) dari titik lubang & jalan rusak; ikut filter jenis
const heatmap = new HeatmapLayer({
  source: new VectorSource(),
  visible: false,
  blur: 22,
  radius: 14,
  weight: (f) => (FILTER.jenis.has(f.get('jenis')) ? 1 : 0),
});

// Layer khusus highlight saat hover
const sorot = new VectorLayer({ source: new VectorSource(), style: gayaSorot });

// ---------------------------------------------------------------
// 3. Popup (Overlay)
// ---------------------------------------------------------------
const container = document.getElementById('popup');
const contentElement = document.getElementById('popup-content');
const closer = document.getElementById('popup-closer');

const overlay = new Overlay({ element: container, autoPan: { animation: { duration: 250 } } });

closer.onclick = function () {
  overlay.setPosition(undefined);
  closer.blur();
  return false;
};

// ---------------------------------------------------------------
// 4. Map dan View (tengah kawasan Jalan Riau)
// ---------------------------------------------------------------
const map = new Map({
  target: 'map',
  layers: [osm, satelit, pemukiman, terdampak, bufferLampu, ruas, segmen, gelap, heatmap, titik, sorot],
  overlays: [overlay],
  view: new View({ center: fromLonLat([101.4295, 0.5335]), zoom: 16 }),
});

// Akses peta dari konsol saat pengembangan (npm run dev)
if (import.meta.env.DEV) window.peta = map;

document.querySelectorAll('input[name="basemap"]').forEach((rb) => {
  rb.addEventListener('change', () => {
    osm.setVisible(rb.value === 'osm');
    satelit.setVisible(rb.value === 'satelit');
  });
});

// ---------------------------------------------------------------
// 5. Isi layer dari sumber data (Supabase atau file statis)
// ---------------------------------------------------------------
function isiLayer(layer, fc) {
  layer.getSource().clear();
  layer.getSource().addFeatures(format.readFeatures(fc));
}

const [fcTitik, fcRuas, fcPemukiman, fcSegmen] = await Promise.all([
  ambilLayer('titik_infrastruktur'),
  ambilLayer('ruas_jalan'),
  ambilLayer('pemukiman'),
  ambilAnalisis('prioritas_segmen'),
]);
isiLayer(titik, fcTitik);
isiLayer(ruas, fcRuas);
isiLayer(pemukiman, fcPemukiman);
isiLayer(segmen, fcSegmen);
// Fokus ke area survey (dipakai saat awal dan oleh tombol ⌖)
function fokusArea(durasi = 0) {
  map.getView().fit(ruas.getSource().getExtent(), { padding: [40, 40, 40, 40], duration: durasi });
}
fokusArea();
heatmap.getSource().addFeatures(titik.getSource().getFeatures().filter((f) => JENIS_KERUSAKAN.includes(f.get('jenis'))));

// Analisis yang bergantung radius (dipanggil ulang saat slider dilepas)
const radius = { lampu: 25, dampak: 50 };
let dataGelap = [];
let dataTerdampak = [];

async function muatLampu() {
  const [fcBuffer, fcGelap] = await Promise.all([
    ambilAnalisis('buffer_lampu', { radius_m: radius.lampu }),
    ambilAnalisis('penerangan_ruas', { radius_m: radius.lampu }),
  ]);
  isiLayer(bufferLampu, fcBuffer);
  isiLayer(gelap, fcGelap);
  dataGelap = fcGelap.features.map((f) => f.properties);
}

async function muatDampak() {
  const fc = await ambilAnalisis('pemukiman_terdampak', { radius_m: radius.dampak });
  isiLayer(terdampak, fc);
  dataTerdampak = fc.features.map((f) => f.properties);
}

await Promise.all([muatLampu(), muatDampak()]);

// Badge sumber data
const badge = document.getElementById('badge-sumber');
if (pakaiSupabase()) {
  badge.className = 'badge text-bg-success';
  badge.textContent = 'Data: Supabase';
} else {
  badge.className = 'badge text-bg-warning';
  badge.textContent = 'Data: file statis';
}

// ---------------------------------------------------------------
// 6. Isi popup per layer
// ---------------------------------------------------------------
const baris = (label, nilai) => (nilai === null || nilai === undefined || nilai === '' ? '' : `<tr><td class="text-secondary">${label}</td><td>${nilai}</td></tr>`);
const tanggal = (iso) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const angka = (n, d = 0) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d });
const lencana = (kelas) => `<span class="badge" style="background:${WARNA_KELAS[kelas]}">${kelas}</span>`;

const POPUP = {
  titik_infrastruktur: (p) =>
    `<strong>${p.kode} · ${p.nama}</strong><table>${baris('Jenis', p.jenis)}${baris('Keterangan', p.keterangan)}${baris('Ruas', p.ruas_kode)}${baris('Waktu survey', tanggal(p.waktu_survey))}</table>` +
    (p.foto ? `<img src="${p.foto}" alt="Foto ${p.nama}">` : '<p class="small text-secondary mt-2 mb-0">Tidak ada foto</p>'),
  ruas_jalan: (p) =>
    `<strong>${p.kode} · ${p.nama}</strong><table>${baris('Jenis', p.jenis_jalan)}${baris('Kondisi', p.kondisi)}${baris('Lebar', p.lebar_m + ' m')}${baris('Panjang', angka(p.panjang_m, 1) + ' m')}${baris('Kepadatan', p.kepadatan)}${baris('Guna lahan', p.guna_lahan)}${baris('Drainase', p.drainase)}${baris('Keterangan', p.keterangan)}</table>`,
  pemukiman: (p) =>
    `<strong>${p.kode} · ${p.nama}</strong><table>${baris('Luas', angka(p.luas_m2, 1) + ' m²')}${baris('Ruas terdekat', p.ruas_terdekat)}</table>`,
  prioritas_segmen: (p) =>
    `<strong>${p.nama_ruas} · segmen ${p.urutan}</strong> ${lencana(p.kelas)}<table>${baris('Panjang', angka(p.panjang_m, 1) + ' m')}${baris('Lubang / rusak', `${p.jumlah_lubang} / ${p.jumlah_rusak}`)}${baris('Kerusakan per 100 m', angka(p.kerusakan_per_100m, 2))}${baris('Nilai kondisi (0,524)', angka(p.nilai_kondisi, 2))}${baris('Nilai lalu lintas (0,294)', angka(p.nilai_lalin, 2))}${baris('Nilai guna lahan (0,182)', angka(p.nilai_lahan, 2))}${baris('<strong>Skor</strong>', `<strong>${angka(p.skor, 2)}</strong>`)}</table>`,
  buffer_lampu: (p) =>
    `<strong>Jangkauan lampu jalan</strong><table>${baris('Jumlah lampu', p.jumlah_lampu)}${baris('Radius', p.radius_m + ' m')}</table>`,
  penerangan_ruas: (p) =>
    `<strong>${p.kode} · ${p.nama}</strong><table>${baris('Tanpa penerangan', angka(p.panjang_gelap_m, 1) + ' m')}${baris('Persen ruas', p.persen_gelap + '%')}${baris('Radius lampu', p.radius_m + ' m')}</table>`,
  pemukiman_terdampak: (p) =>
    `<strong>${p.kode} · ${p.nama}</strong><table>${baris('Titik kerusakan ≤ ' + p.radius_m + ' m', p.jumlah_kerusakan)}${baris('Luas terdampak', angka(p.luas_terdampak_m2, 1) + ' m²')}${baris('Persen luas', p.persen_terdampak + '%')}</table>`,
};

const bisaDiklik = (layer) => POPUP[layer.get('nama')] !== undefined;

map.on('singleclick', function (evt) {
  let hasil = null;
  map.forEachFeatureAtPixel(evt.pixel, (feature, layer) => {
    hasil = { feature, nama: layer.get('nama') };
    return true;
  }, { layerFilter: bisaDiklik, hitTolerance: 4 });
  if (!hasil) {
    overlay.setPosition(undefined);
    return;
  }
  contentElement.innerHTML = POPUP[hasil.nama](hasil.feature.getProperties());
  overlay.setPosition(evt.coordinate);
});

// ---------------------------------------------------------------
// 7. Highlight saat kursor di atas fitur
// ---------------------------------------------------------------
let terakhir = null;
map.on('pointermove', function (evt) {
  if (evt.dragging) return;
  let fitur = null;
  map.forEachFeatureAtPixel(evt.pixel, (f) => {
    fitur = f;
    return true;
  }, { layerFilter: (l) => bisaDiklik(l) && l !== bufferLampu, hitTolerance: 4 });
  map.getTargetElement().style.cursor = fitur ? 'pointer' : '';
  if (fitur === terakhir) return;
  terakhir = fitur;
  sorot.getSource().clear();
  if (fitur) sorot.getSource().addFeature(fitur);
});

// ---------------------------------------------------------------
// 8. Checkbox visibilitas layer (pola modul P12)
// ---------------------------------------------------------------
const DAFTAR_LAYER = {
  'lyr-titik': titik, 'lyr-ruas': ruas, 'lyr-pemukiman': pemukiman, 'lyr-segmen': segmen,
  'lyr-buffer': bufferLampu, 'lyr-gelap': gelap, 'lyr-terdampak': terdampak, 'lyr-heatmap': heatmap,
};
Object.entries(DAFTAR_LAYER).forEach(([id, layer]) => {
  const cb = document.getElementById(id);
  layer.setVisible(cb.checked);
  cb.addEventListener('change', () => layer.setVisible(cb.checked));
});

function nyalakan(id) {
  const cb = document.getElementById(id);
  cb.checked = true;
  DAFTAR_LAYER[id].setVisible(true);
}

// ---------------------------------------------------------------
// 9. Filter: checkbox jenis titik (dengan jumlah) + list box
// ---------------------------------------------------------------
const jumlahJenis = {};
titik.getSource().getFeatures().forEach((f) => {
  jumlahJenis[f.get('jenis')] = (jumlahJenis[f.get('jenis')] || 0) + 1;
});

const wadahJenis = document.getElementById('filter-jenis');
wadahJenis.innerHTML = Object.keys(IKON).map((jenis, i) => `
  <div class="form-check">
    <input class="form-check-input" type="checkbox" id="jenis-${i}" value="${jenis}" checked>
    <label class="form-check-label d-flex align-items-center gap-2" for="jenis-${i}">
      <img src="${IKON[jenis]}" width="18" height="18" alt="">${jenis}
      <span class="badge rounded-pill text-bg-light border ms-auto">${jumlahJenis[jenis] || 0}</span>
    </label>
  </div>`).join('');

const infoFilter = document.getElementById('info-filter');
function perbaruiInfoFilter() {
  const tampilTitik = titik.getSource().getFeatures().filter((f) => FILTER.jenis.has(f.get('jenis'))).length;
  const tampilSegmen = segmen.getSource().getFeatures().filter((f) => FILTER.kelas === 'semua' || f.get('kelas') === FILTER.kelas).length;
  const tampilRuas = ruas.getSource().getFeatures().filter((f) => FILTER.kondisi === 'semua' || f.get('kondisi') === FILTER.kondisi).length;
  infoFilter.textContent = `Tampil: ${tampilTitik} titik · ${tampilRuas} ruas · ${tampilSegmen} segmen`;
}

wadahJenis.querySelectorAll('input').forEach((cb) => {
  cb.addEventListener('change', () => {
    if (cb.checked) FILTER.jenis.add(cb.value);
    else FILTER.jenis.delete(cb.value);
    titik.changed();
    heatmap.changed();
    overlay.setPosition(undefined);
    perbaruiInfoFilter();
  });
});

document.getElementById('filter-kondisi').addEventListener('change', (e) => {
  FILTER.kondisi = e.target.value;
  if (FILTER.kondisi !== 'semua') nyalakan('lyr-ruas');
  ruas.changed();
  overlay.setPosition(undefined);
  perbaruiInfoFilter();
});

document.getElementById('filter-kelas').addEventListener('change', (e) => {
  FILTER.kelas = e.target.value;
  if (FILTER.kelas !== 'semua') nyalakan('lyr-segmen');
  segmen.changed();
  overlay.setPosition(undefined);
  perbaruiInfoFilter();
});
perbaruiInfoFilter();

// ---------------------------------------------------------------
// 10. Ringkasan hasil analisis di panel
// ---------------------------------------------------------------
function perbaruiRingkasan() {
  const jumlahKelas = { Tinggi: 0, Sedang: 0, Rendah: 0 };
  segmen.getSource().getFeatures().forEach((f) => jumlahKelas[f.get('kelas')]++);
  const terdampakUrut = dataTerdampak.filter((p) => p.jumlah_kerusakan > 0).sort((a, b) => b.persen_terdampak - a.persen_terdampak);

  document.getElementById('ringkasan').innerHTML = `
    <div class="mb-2">Segmen: ${Object.entries(jumlahKelas).map(([k, n]) => `${lencana(k)} ${n}`).join(' ')}</div>
    <table class="table table-sm mb-2">
      <thead><tr><th>Ruas tanpa lampu (${radius.lampu} m)</th><th class="text-end">%</th></tr></thead>
      <tbody>${[...dataGelap].sort((a, b) => b.persen_gelap - a.persen_gelap).map((p) => `<tr><td>${p.nama}</td><td class="text-end">${p.persen_gelap}</td></tr>`).join('')}</tbody>
    </table>
    <table class="table table-sm mb-0">
      <thead><tr><th>Pemukiman terdampak (${radius.dampak} m)</th><th class="text-end">%</th></tr></thead>
      <tbody>${terdampakUrut.map((p) => `<tr><td>${p.nama}</td><td class="text-end">${p.persen_terdampak}</td></tr>`).join('') || '<tr><td colspan="2" class="text-secondary">Tidak ada</td></tr>'}</tbody>
    </table>`;
}
perbaruiRingkasan();

// ---------------------------------------------------------------
// 11. Slider radius: panggil ulang fungsi analisis di Supabase
// ---------------------------------------------------------------
const sliderLampu = document.getElementById('radius-lampu');
const sliderDampak = document.getElementById('radius-dampak');
const infoSlider = document.getElementById('info-slider');

if (!pakaiSupabase()) {
  // Mode statis: file cadangan hanya untuk radius bawaan
  sliderLampu.disabled = true;
  sliderDampak.disabled = true;
  infoSlider.textContent = MODE === 'supabase'
    ? 'Supabase tidak terhubung, radius dikunci ke nilai bawaan.'
    : 'Mode file statis: radius dikunci ke nilai bawaan.';
}

sliderLampu.addEventListener('input', () => { document.getElementById('nilai-lampu').textContent = sliderLampu.value; });
sliderDampak.addEventListener('input', () => { document.getElementById('nilai-dampak').textContent = sliderDampak.value; });

sliderLampu.addEventListener('change', async () => {
  radius.lampu = Number(sliderLampu.value);
  infoSlider.textContent = 'Menghitung ulang di database…';
  await muatLampu();
  infoSlider.textContent = '';
  perbaruiRingkasan();
});
sliderDampak.addEventListener('change', async () => {
  radius.dampak = Number(sliderDampak.value);
  infoSlider.textContent = 'Menghitung ulang di database…';
  await muatDampak();
  infoSlider.textContent = '';
  perbaruiRingkasan();
});

// ---------------------------------------------------------------
// 12. Legenda
// ---------------------------------------------------------------
const itemGaris = (warna, teks, tinggi = 6, extra = '') => `<div class="legenda-item"><span class="legenda-garis" style="background:${warna};height:${tinggi}px;${extra}"></span>${teks}</div>`;
const itemKotak = (warna, teks, garis = 'transparent') => `<div class="legenda-item"><span class="legenda-kotak" style="background:${warna};border-color:${garis}"></span>${teks}</div>`;

document.getElementById('legenda').innerHTML = `
  <div class="fw-semibold mb-1">Titik infrastruktur</div>
  ${Object.entries(IKON).map(([jenis, src]) => `<div class="legenda-item"><img src="${src}" alt="">${jenis}</div>`).join('')}
  <div class="fw-semibold mt-2 mb-1">Prioritas segmen</div>
  ${Object.entries(WARNA_KELAS).map(([k, w]) => itemGaris(w, k)).join('')}
  <div class="fw-semibold mt-2 mb-1">Ruas: kondisi survey (warna) · kepadatan (tebal)</div>
  ${Object.entries(WARNA_KONDISI).map(([k, w]) => itemGaris(w, k)).join('')}
  ${Object.entries(TEBAL_KEPADATAN).map(([k, t]) => itemGaris('#555', 'kepadatan ' + k, t)).join('')}
  <div class="fw-semibold mt-2 mb-1">Penerangan</div>
  ${itemKotak('rgba(250, 204, 21, 0.45)', 'Jangkauan lampu', '#CA8A04')}
  ${itemGaris('repeating-linear-gradient(90deg,#1E1B4B 0 8px,transparent 8px 12px)', 'Ruas tanpa penerangan', 4)}
  <div class="fw-semibold mt-2 mb-1">Pemukiman</div>
  ${itemKotak('rgba(91, 123, 166, 0.35)', 'Area pemukiman', '#5B7BA6')}
  ${KELAS_TERDAMPAK.map((k) => itemKotak(k.warna, k.min === 0 ? k.label : 'Luas terdampak ' + k.label, '#7F1D1D')).join('')}
  <div class="fw-semibold mt-2 mb-1">Heatmap</div>
  ${itemGaris('linear-gradient(90deg,#00f,#0ff,#0f0,#ff0,#f00)', 'Kepadatan kerusakan rendah → tinggi', 8)}`;

// ---------------------------------------------------------------
// 13. Tombol di peta: kembali fokus ke area survey & buka panel info
// ---------------------------------------------------------------
function buatTombol(simbol, judul, kelas, aksi) {
  const tombol = document.createElement('button');
  tombol.type = 'button';
  tombol.innerHTML = simbol;
  tombol.title = judul;
  tombol.addEventListener('click', aksi);
  const wadah = document.createElement('div');
  wadah.className = `${kelas} ol-unselectable ol-control`;
  wadah.appendChild(tombol);
  return new Control({ element: wadah });
}

map.addControl(buatTombol('⌖', 'Kembali fokus ke area survey', 'kontrol-fokus', () => fokusArea(500)));

// Panel informasi bisa disembunyikan agar peta lebih lebar
const panelInfo = document.getElementById('panel-info');
const kontrolInfo = buatTombol('ℹ', 'Tampilkan panel informasi', 'kontrol-info', () => aturPanelInfo(true));
function aturPanelInfo(tampil) {
  panelInfo.classList.toggle('tersembunyi', !tampil);
  kontrolInfo.element.style.display = tampil ? 'none' : '';
  map.updateSize();
}
map.addControl(kontrolInfo);
document.getElementById('tutup-info').addEventListener('click', () => aturPanelInfo(false));
aturPanelInfo(true);
