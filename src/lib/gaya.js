import { Circle, Fill, Icon, Stroke, Style, Text } from 'ol/style.js';

export const FILTER = {
  jenis: new Set(['Lubang jalan', 'Lampu jalan', 'Halte', 'Rambu']),
  tampilan: 'prioritas', // prioritas | penerangan | dampak | heatmap
};

export const IKON = {
  'Lubang jalan': 'icon/lubang.svg',
  'Lampu jalan': 'icon/lampu.svg',
  'Halte': 'icon/halte.svg',
  'Rambu': 'icon/rambu.svg',
};

const cacheIkon = {};
export function gayaTitik(feature) {
  const jenis = feature.get('jenis');
  if (!FILTER.jenis.has(jenis)) return null;
  if (!cacheIkon[jenis]) {
    cacheIkon[jenis] = new Style({
      image: new Icon({ src: IKON[jenis], width: 24, height: 24, anchor: [0.5, 0.5] }),
    });
  }
  return cacheIkon[jenis];
}

export const WARNA_KELAS = { Tinggi: '#B42318', Sedang: '#E8A33D', Rendah: '#2E7D5B' };

// Ruas jalan diwarnai langsung menurut kelas prioritasnya (tanpa segmen)
export function gayaRuas(feature) {
  // Di tampilan analisis lain, ruas dibuat abu-abu agar tidak bentrok dengan warna analisis
  if (FILTER.tampilan !== 'prioritas') {
    return [
      new Style({ stroke: new Stroke({ color: '#ffffff', width: 7, lineCap: 'round' }) }),
      new Style({ stroke: new Stroke({ color: '#6B7280', width: 3.5, lineCap: 'round' }) }),
    ];
  }
  return [
    new Style({ stroke: new Stroke({ color: '#ffffff', width: 10, lineCap: 'round' }) }),
    new Style({ stroke: new Stroke({ color: WARNA_KELAS[feature.get('kelas')] || '#666666', width: 6, lineCap: 'round' }) }),
  ];
}

export function gayaPemukiman(feature) {
  return new Style({
    fill: new Fill({ color: 'rgba(91, 123, 166, 0.25)' }),
    stroke: new Stroke({ color: '#5B7BA6', width: 1.2 }),
    text: new Text({
      text: feature.get('nama'),
      font: '600 11px sans-serif',
      fill: new Fill({ color: '#1B1F24' }),
      stroke: new Stroke({ color: '#ffffff', width: 3 }),
      overflow: false,
    }),
  });
}

export const KELAS_TERDAMPAK = [
  { min: 75, warna: 'rgba(127, 29, 29, 0.75)', label: '≥ 75%' },
  { min: 50, warna: 'rgba(185, 28, 28, 0.60)', label: '50–74%' },
  { min: 25, warna: 'rgba(239, 68, 68, 0.50)', label: '25–49%' },
  { min: 1, warna: 'rgba(252, 165, 165, 0.55)', label: '1–24%' },
  { min: 0, warna: 'rgba(200, 200, 200, 0.25)', label: 'Tidak terdampak' },
];
export const warnaTerdampak = (persen) => KELAS_TERDAMPAK.find((k) => persen >= k.min).warna;

export function gayaTerdampak(feature) {
  return new Style({
    fill: new Fill({ color: warnaTerdampak(feature.get('persen_terdampak')) }),
    stroke: new Stroke({ color: '#7F1D1D', width: 1 }),
  });
}

export const gayaBufferLampu = new Style({
  fill: new Fill({ color: 'rgba(250, 204, 21, 0.30)' }),
  stroke: new Stroke({ color: '#CA8A04', width: 1.5 }),
});

export const gayaGelap = new Style({
  stroke: new Stroke({ color: '#1E1B4B', width: 4, lineDash: [8, 6] }),
});

const SOROT = {
  Point: new Style({ image: new Circle({ radius: 16, stroke: new Stroke({ color: '#0EA5E9', width: 3 }) }) }),
  LineString: new Style({ stroke: new Stroke({ color: 'rgba(27, 31, 36, 0.35)', width: 15, lineCap: 'round' }) }),
  Polygon: new Style({ stroke: new Stroke({ color: '#0EA5E9', width: 3 }), fill: new Fill({ color: 'rgba(14, 165, 233, 0.15)' }) }),
};
export function gayaSorot(feature) {
  const tipe = feature.getGeometry().getType().replace('Multi', '');
  return SOROT[tipe];
}

// Ruas yang sedang dipilih (dari daftar ruas atau klik peta)
export const gayaTerpilih = [
  new Style({ stroke: new Stroke({ color: 'rgba(14, 165, 233, 0.35)', width: 20, lineCap: 'round' }) }),
  new Style({ stroke: new Stroke({ color: '#0EA5E9', width: 12, lineCap: 'round' }) }),
];
