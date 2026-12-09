import 'bootstrap/dist/css/bootstrap.min.css';
import './style.css';
import { ambilLayer } from './lib/data.js';

const [titik, ruas, pemukiman] = await Promise.all([
  ambilLayer('titik_infrastruktur'),
  ambilLayer('ruas_jalan'),
  ambilLayer('pemukiman'),
]);

const totalKm = ruas.features.reduce((s, f) => s + Number(f.properties.panjang_m), 0) / 1000;

const stat = {
  titik: titik.features.length,
  lubang: titik.features.filter((f) => f.properties.jenis === 'Lubang jalan').length,
  ruas: ruas.features.length,
  pemukiman: pemukiman.features.length,
  km: totalKm.toLocaleString('id-ID', { maximumFractionDigits: 1 }),
};

document.querySelectorAll('[data-stat]').forEach((el) => {
  el.textContent = stat[el.dataset.stat];
});
