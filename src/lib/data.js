import { supabase } from './supabase.js';

export const MODE = import.meta.env.VITE_DATA_MODE || 'static';

export const status = { supabase: 0, statis: 0 };
export const pakaiSupabase = () => MODE === 'supabase' && supabase !== null && status.statis === 0;

const RPC_LAYER = {
  titik_infrastruktur: 'get_titik_infrastruktur',
  ruas_jalan: 'get_ruas_jalan',
  pemukiman: 'get_pemukiman',
  segmen_jalan: 'get_segmen_jalan',
};

async function panggilRpc(fungsi, parameter = {}) {
  if (MODE !== 'supabase' || !supabase) return null;
  const { data, error } = await supabase.rpc(fungsi, parameter);
  if (error || !data) {
    console.warn(`Supabase gagal (${fungsi}), pakai data statis.`, error);
    return null;
  }
  status.supabase++;
  return data;
}

async function bacaStatis(path) {
  status.statis++;
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
  return res.json();
}

export async function ambilLayer(nama) {
  return (await panggilRpc(RPC_LAYER[nama])) ?? bacaStatis(`data/${nama}.geojson`);
}

export async function ambilAnalisis(nama, parameter = {}) {
  return (await panggilRpc(nama, parameter)) ?? bacaStatis(`data/analisis/${nama}.geojson`);
}

export async function ambilBobot() {
  if (MODE === 'supabase' && supabase) {
    const { data, error } = await supabase.from('v_bobot_dipakai').select('*');
    if (!error && data) return data;
  }
  return bacaStatis('data/analisis/bobot.json');
}
