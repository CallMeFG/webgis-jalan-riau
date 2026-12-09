import GeoJSON from 'ol/format/GeoJSON.js';

// Jarak (m) dari tiap area pemukiman ke titik lubang jalan terdekat.
// Dipakai agar tabel pemukiman tetap informatif walau tidak ada yang berada dalam radius dampak.
// Hitungan di EPSG:3857; selisihnya dengan jarak sebenarnya di khatulistiwa < 0,1 persen.
export function jarakLubangTerdekat(fcPemukiman, fcTitik) {
  const format = new GeoJSON({ featureProjection: 'EPSG:3857' });
  const lubang = format
    .readFeatures(fcTitik)
    .filter((f) => f.get('jenis') === 'Lubang jalan')
    .map((f) => f.getGeometry().getCoordinates());
  const hasil = {};
  format.readFeatures(fcPemukiman).forEach((f) => {
    const poligon = f.getGeometry();
    let min = Infinity;
    lubang.forEach((c) => {
      if (poligon.intersectsCoordinate(c)) { min = 0; return; }
      const dekat = poligon.getClosestPoint(c);
      min = Math.min(min, Math.hypot(dekat[0] - c[0], dekat[1] - c[1]));
    });
    hasil[f.get('kode')] = Number.isFinite(min) ? Math.round(min) : null;
  });
  return hasil;
}
