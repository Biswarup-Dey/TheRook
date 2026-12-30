import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase=createClient('https://gztecqttasakdareljqa.supabase.co','sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN');
const count=document.getElementById('activeUserCount');
if(count){
  try{
    const {data,error}=await supabase.rpc('get_active_blunderer_count');
    if(error)throw error;
    count.textContent=new Intl.NumberFormat().format(Number(data));
  }catch{
    count.textContent='many';
  }
}
