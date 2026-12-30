import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase = createClient('https://gztecqttasakdareljqa.supabase.co', 'sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const count = document.getElementById('activeUserCount');
const label = document.getElementById('activeUserLabel');

if (count) {
  try {
    const { data, error } = await supabase.rpc('get_active_blunderer_count');
    if (error) throw error;
    const total = Number(data);
    count.textContent = new Intl.NumberFormat().format(total);
    if (label) label.textContent = total === 1 ? 'blunderer' : 'blunderers';
  } catch {
    count.textContent = '—';
  }
}
