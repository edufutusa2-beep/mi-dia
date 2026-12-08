/* Rutina en casa · sincronización en la nube (Supabase, misma cuenta que Mi Día)
   - Los datos se guardan siempre en el dispositivo (funciona sin conexión).
   - Con la sesión iniciada, cada cambio se sube a su propia tabla "rutina_items" (Mi Día no la usa ni la ve).
   - Al abrir, al volver a la app y cada minuto se descargan los cambios de otros dispositivos.
   - Conflictos: los cambios locales pendientes de subir ganan; si no hay, manda la nube. */
(function(){
"use strict";
const CFG=window.MIDIA_CONFIG||{},A=window.RutinaApp,box=document.getElementById('acctBody');
if(!A||!box)return;
const UKEY='rutina-cloud-user',LKEY='rutina-lastpull';
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sb=null,session=null,busy=false,lastSync=0,lastErr='',timer=0;

function draw(msg){
 if(!sb){box.innerHTML='<p class="err">No se pudo cargar la conexión con la nube. Revisa tu conexión y vuelve a abrir la app.</p>';return}
 if(!session){
  box.innerHTML=`<input id="cEmail" type="email" autocomplete="username" inputmode="email" placeholder="Correo"><input id="cPass" type="password" autocomplete="current-password" placeholder="Contraseña"><button class="main" id="cIn">Entrar</button><p class="err" id="cErr">${esc(msg||'')}</p>`;
  document.getElementById('cIn').onclick=login;return}
 const t=lastSync?new Date(lastSync).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'';
 const pend=A.pending();
 const st=!navigator.onLine?['w','Sin conexión: se subirá al volver internet']:/rutina_items|42P01|PGRST20/.test(lastErr)?['w','Falta crear la tabla de la rutina en Supabase (paso de una sola vez).']:lastErr?['w','No se pudo sincronizar. Lo reintento solo.']:busy?['w','Sincronizando…']:pend?['w',`${pend} cambio${pend===1?'':'s'} por subir`]:['',`Sincronizado${t?' a las '+t:''}`];
 box.innerHTML=`<div class="st"><i class="${st[0]}"></i>${esc(st[1])}</div><small>Conectado como <b>${esc(session.user.email||'')}</b></small><div class="bkb"><button id="cSync">Sincronizar ahora</button><button id="cOut">Cerrar sesión</button></div>`;
 document.getElementById('cSync').onclick=()=>sync(false);
 document.getElementById('cOut').onclick=logout;
}
function trErr(e){const m=String(e&&e.message||e);if(/Invalid login/i.test(m))return'Correo o contraseña incorrectos.';if(/Email not confirmed/i.test(m))return'Tienes que confirmar tu correo antes de entrar.';if(/fetch|network/i.test(m))return'Sin conexión. Inténtalo de nuevo.';return'No se pudo entrar: '+m}
async function login(){
 const email=document.getElementById('cEmail').value.trim(),password=document.getElementById('cPass').value;
 if(!email||!password){draw('Escribe tu correo y tu contraseña.');return}
 const b=document.getElementById('cIn');b.disabled=true;b.textContent='Entrando…';
 const {error}=await sb.auth.signInWithPassword({email,password});
 if(error){draw(trErr(error));return}
}
async function logout(){try{await sb.auth.signOut()}catch(e){}A.setCol(null);ls.set(UKEY,null);ls.set(LKEY,null);session=null;draw('Sesión cerrada. Tus datos siguen guardados en este móvil y en tu cuenta.')}

const adapter={doc:id=>({set:data=>{if(!session)return Promise.reject(new Error('sin sesión'));return sb.from('rutina_items').upsert({user_id:session.user.id,id,data:{...data,_u:Date.now()}},{onConflict:'user_id,id'}).then(r=>{if(r.error)throw r.error;setTimeout(()=>draw(),50)})}})};

async function sync(quiet){
 if(!sb||!session||busy)return;
 if(!navigator.onLine){draw();return}
 busy=true;draw();
 try{
  const full=ls.get(UKEY,null)!==session.user.id;
  let last=full?null:ls.get(LKEY,null);
  let q=sb.from('rutina_items').select('id,data,updated_at');
  if(last)q=q.gte('updated_at',last);
  const {data,error}=await q.order('updated_at',{ascending:true}).limit(5000);
  if(error)throw error;
  for(const r of data||[])if(!last||r.updated_at>last)last=r.updated_at;
  A.merge((data||[]).map(r=>r.data),adapter,full);
  ls.set(UKEY,session.user.id);if(last)ls.set(LKEY,last);
  lastSync=Date.now();lastErr='';
 }catch(e){lastErr=String(e&&(e.code||'')+' '+(e.message||e))}
 finally{busy=false;draw()}
}

try{
 if(!window.supabase||!CFG.supabaseUrl)throw new Error('sin librería');
 sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'rutina-auth'}});
}catch(e){sb=null}
draw();
if(!sb)return;
sb.auth.onAuthStateChange((ev,s)=>{session=s||null;if(s){A.setCol(adapter);sync(true)}else A.setCol(null);draw()});
sb.auth.getSession().then(({data})=>{session=data&&data.session||null;if(session){A.setCol(adapter);sync(true)}draw()});
timer=setInterval(()=>{if(document.visibilityState==='visible')sync(true)},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sync(true)});
window.addEventListener('online',()=>sync(true));
})();
