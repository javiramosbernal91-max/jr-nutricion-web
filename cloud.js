'use strict';
/* JR Nutrición · Sincronización automática con GitHub (1.20.0). Autorizada expresamente por el profesional (04/12/2026).
   - Los datos se cifran EN EL APARATO (AES-GCM 256, clave derivada de su contraseña con PBKDF2-SHA256) antes de subirse.
     A GitHub solo llega un bloque cifrado: sin la contraseña no se puede leer.
   - Se guardan en un gist secreto de su cuenta (archivo jr-nutricion-sync.json). La llave (token) solo necesita el permiso «gist».
   - Llave, contraseña y estado se guardan solo en este navegador (CLOUD_KEY); nunca van en la copia JSON ni en la nube.
   - Combina con syncMerge (campo a campo, pesajes sumados, borrados respetados): igual que «Recibir datos → Combinar».
   - Las fotos (IndexedDB) y la página del cliente no se sincronizan. */
(function(){
  const CLOUD_KEY='jr-nutricion-cloud', FILE='jr-nutricion-sync.json', API='https://api.github.com', ITER=310000;
  const TOKEN_URL='https://github.com/settings/tokens/new?scopes=gist&description=JR%20Nutricion%20sincronizacion';
  let cfg=load(), busy=false, again=false, timer=null, status={state:cfg?'idle':'off',at:cfg?.lastSync||null,msg:''}, keyCache=null, suppress=false;
  function load(){try{const c=JSON.parse(localStorage.getItem(CLOUD_KEY)||'null');return c&&c.token&&c.pass?c:null;}catch(e){return null;}}
  function store(){try{if(cfg)localStorage.setItem(CLOUD_KEY,JSON.stringify(cfg));else localStorage.removeItem(CLOUD_KEY);}catch(e){}}
  const enc=new TextEncoder(), dec=new TextDecoder();
  const b64=buf=>{const a=new Uint8Array(buf);let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s);};
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function pipe(bytes,stream){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());}
  async function hash(str){return b64(await crypto.subtle.digest('SHA-256',enc.encode(str)));}
  async function keyFor(pass,salt){
    const id=pass+'|'+b64(salt);if(keyCache&&keyCache.id===id)return keyCache.key;
    const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    keyCache={id,key};return key;
  }
  async function seal(obj,pass,saltB64){
    const salt=saltB64?unb64(saltB64):crypto.getRandomValues(new Uint8Array(16));const iv=crypto.getRandomValues(new Uint8Array(12));
    let bytes=enc.encode(JSON.stringify(obj));const z=typeof CompressionStream==='function';if(z)bytes=await pipe(bytes,new CompressionStream('gzip'));
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(pass,salt),bytes);
    return JSON.stringify({app:'jr-nutricion',v:1,kdf:'PBKDF2-SHA256',iter:ITER,salt:b64(salt),iv:b64(iv),z,data:b64(ct),at:new Date().toISOString()});
  }
  async function open(text,pass){
    let p;try{p=JSON.parse(text);}catch(e){throw new Error('El archivo de la nube está dañado.');}
    if(!p||p.app!=='jr-nutricion'||!p.data)throw new Error('El archivo de la nube no es de JR Nutrición.');
    let bytes;try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(p.iv)},await keyFor(pass,unb64(p.salt)),unb64(p.data)));}
    catch(e){const err=new Error('La contraseña no coincide con la que usaste en tu otro aparato.');err.badPass=true;throw err;}
    if(p.z)bytes=await pipe(bytes,new DecompressionStream('gzip'));
    return {data:JSON.parse(dec.decode(bytes)),salt:p.salt};
  }
  async function gh(method,path,token,body){
    let res;try{res=await fetch(API+path,{method,headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});}
    catch(e){const err=new Error('Sin conexión. Se sincronizará cuando vuelva internet.');err.offline=true;throw err;}
    if(res.status===401)throw new Error('GitHub no acepta la llave (puede haber caducado o estar mal copiada). Crea una nueva en Ajustes.');
    if(res.status===403||res.status===429)throw new Error('GitHub ha limitado las peticiones o la llave no tiene el permiso «gist». Prueba en unos minutos.');
    if(res.status===404)return null;
    if(!res.ok)throw new Error('GitHub ha respondido con un error ('+res.status+'). Se reintentará.');
    return res.status===204?{}:res.json();
  }
  async function fileText(g,token){
    const f=g&&g.files&&g.files[FILE];if(!f)return null;
    if(!f.truncated&&typeof f.content==='string')return f.content;
    const r=await fetch(f.raw_url,{cache:'no-store'});if(!r.ok)throw new Error('No se pudo descargar el archivo de la nube.');return r.text();
  }
  async function findGist(token){
    for(let page=1;page<=10;page++){const list=await gh('GET',`/gists?per_page=100&page=${page}`,token);if(!list||!list.length)return null;
      const g=list.find(x=>x.files&&x.files[FILE]);if(g)return g.id;if(list.length<100)return null;}
    return null;
  }
  const version=g=>String(g?.history?.[0]?.version||g?.updated_at||'');
  function setStatus(state,msg){status={state,at:cfg?.lastSync||null,msg:msg||''};paint();}
  function ago(iso){if(!iso)return 'nunca';const s=Math.round((Date.now()-new Date(iso).getTime())/1000);if(s<45)return 'ahora mismo';const m=Math.round(s/60);if(m<60)return `hace ${m} min`;const h=Math.round(m/60);if(h<24)return `hace ${h} h`;return new Date(iso).toLocaleDateString('es-ES');}
  function paint(){
    const box=document.querySelector('.local-status');if(box){const t=box.querySelector('span:last-child');const dot=box.querySelector('.status-dot');
      const txt=status.state==='off'?'Datos guardados solo en este dispositivo':status.state==='syncing'?'☁ Sincronizando…':status.state==='error'?`⚠ ${status.msg||'Sin sincronizar'}`:`☁ Sincronizado ${ago(status.at)}`;
      if(t)t.textContent=txt;box.title=status.msg||'';box.classList.toggle('cloud-error',status.state==='error');box.classList.toggle('cloud-on',status.state!=='off');
      if(dot)dot.style.background=status.state==='error'?'#ff9a3d':status.state==='off'?'':'#2de2ff';}
    const s=document.getElementById('cloud-status');if(s)s.textContent=status.state==='off'?'Desactivada en este aparato.':status.state==='syncing'?'Sincronizando…':status.state==='error'?`⚠ ${status.msg}`:`Activa · última sincronización ${ago(status.at)}.`;
  }
  // Tras combinar, el plan abierto en el editor apunta al objeto nuevo (si no, sus cambios se perderían).
  function afterMerge(){
    const editingId=(typeof editingDietId!=='undefined')?editingDietId:null;const before=editingId?JSON.stringify(currentDiet):null;
    state=normalizeState(state);syncSnap=new Map();suppress=true;try{saveState();}finally{suppress=false;}
    if(editingId){const d=state.diets.find(x=>x.id===editingId);if(d){currentDiet=d;if(JSON.stringify(d)!==before&&!document.activeElement?.closest?.('#diet-editor'))renderDietEditor();}else{currentDiet=null;editingDietId=null;renderDietEditor();}}
    const modalOpen=!!document.querySelector('#modal-backdrop:not(.hidden)');
    try{renderDashboard();renderClients();renderFoods();if(typeof renderRecipes==='function')renderRecipes();refreshPlannerClientSelect();renderTemplatePicker();if(!modalOpen&&typeof updateMetrics==='function')updateMetrics();}catch(e){console.warn(e);}
  }
  async function syncNow(){
    if(!cfg)return false;if(busy){again=true;return false;}busy=true;clearTimeout(timer);setStatus('syncing');
    try{
      let g=cfg.gistId?await gh('GET',`/gists/${cfg.gistId}`,cfg.token):null;
      if(!g){const id=await findGist(cfg.token);g=id?await gh('GET',`/gists/${id}`,cfg.token):null;cfg.gistId=g?g.id:null;}
      let merged=false;
      if(g&&version(g)!==cfg.lastVersion){const txt=await fileText(g,cfg.token);if(txt){const r=await open(txt,cfg.pass);cfg.salt=r.salt;const res=syncMerge(r.data);merged=res.added+res.updated+res.removed>0;afterMerge();}}
      const body=JSON.stringify(state);const h=await hash(body);
      if(!g||h!==cfg.lastHash||!cfg.lastVersion){
        const content=await seal(JSON.parse(body),cfg.pass,cfg.salt);
        const out=g?await gh('PATCH',`/gists/${g.id}`,cfg.token,{files:{[FILE]:{content}}}):await gh('POST','/gists',cfg.token,{description:'JR Nutrición · datos cifrados (no borrar)',public:false,files:{[FILE]:{content}}});
        if(!out)throw new Error('No se pudo guardar en GitHub.');cfg.gistId=out.id;cfg.lastVersion=version(out);if(!cfg.salt)cfg.salt=JSON.parse(content).salt;
      } else if(g)cfg.lastVersion=version(g);
      cfg.lastHash=h;cfg.lastSync=new Date().toISOString();cfg.lastError='';store();setStatus('ok');
      if(typeof markBackup==='function'){markBackup();if(typeof renderBackupReminder==='function')renderBackupReminder();}
      if(merged&&typeof toast==='function')toast('☁ Datos actualizados con los cambios de tu otro aparato.');
      return true;
    }catch(e){
      if(cfg){cfg.lastError=e.message;store();}setStatus('error',e.message);if(!e.offline)console.warn('Sincronización:',e);
      if(e.badPass&&typeof toast==='function')toast('⚠ '+e.message+' Revísala en Ajustes.');
      return false;
    }finally{busy=false;if(again){again=false;schedule(1500);}}
  }
  function schedule(ms=5000){if(!cfg||suppress)return;clearTimeout(timer);timer=setTimeout(syncNow,ms);}
  async function enable(token,pass){
    token=String(token||'').trim();pass=String(pass||'');
    if(!window.crypto||!crypto.subtle)throw new Error('Para sincronizar, abre la app desde su dirección de internet (https://…), no desde un archivo.');
    if(!/^(gh[pousr]_|github_pat_)[A-Za-z0-9_]{20,}$/.test(token))throw new Error('Eso no parece una llave de GitHub: debe empezar por «ghp_» o «github_pat_».');
    if(pass.length<8)throw new Error('La contraseña debe tener al menos 8 caracteres.');
    const user=await gh('GET','/user',token);if(!user)throw new Error('GitHub no reconoce la llave.');
    const id=await findGist(token);let salt=null;
    if(id){const g=await gh('GET',`/gists/${id}`,token);const txt=await fileText(g,token);if(txt){const r=await open(txt,pass);salt=r.salt;}}
    cfg={token,pass,gistId:id||null,salt,lastVersion:'',lastHash:'',lastSync:null,user:user.login};store();
    const ok=await syncNow();if(!ok)throw new Error(cfg?.lastError||'No se pudo sincronizar.');
    return {existed:!!id,user:user.login};
  }
  function disable(){cfg=null;keyCache=null;store();setStatus('off');}
  function mountSettings(root){
    if(!root)return;
    const on=!!cfg;
    root.innerHTML=on?`<h3>☁️ Sincronización automática</h3>
      <p class="small-muted" id="cloud-status"></p>
      <p class="small-muted">Cuenta de GitHub: <strong>${escapeHtml(cfg.user||'')}</strong>. Se sincroniza sola al abrir la app, al volver a ella y unos segundos después de cada cambio. Los datos viajan y se guardan cifrados con tu contraseña.</p>
      <div class="share-actions"><button type="button" class="btn btn-primary" id="cloud-now">🔄 Sincronizar ahora</button><button type="button" class="btn btn-ghost" id="cloud-off">Desactivar en este aparato</button></div>`
     :`<h3>☁️ Sincronización automática <span class="pill-new">nuevo</span></h3>
      <p class="small-muted">Para que el móvil y el PC tengan siempre lo mismo sin pasar archivos. Se hace <strong>una vez en cada aparato</strong>, con la misma contraseña en todos:</p>
      <ol class="cloud-steps small-muted">
        <li><a class="btn btn-secondary" href="${TOKEN_URL}" target="_blank" rel="noopener">1 · Crear mi llave en GitHub</a><br>En «Expiration» elige <strong>No expiration</strong>, baja y pulsa <strong>Generate token</strong>. Copia el código (empieza por <code>ghp_</code>). En el segundo aparato puedes usar la misma llave o crear otra.</li>
        <li><label class="field"><span>2 · Pega aquí la llave</span><input id="cloud-token" type="password" autocomplete="off" spellcheck="false" placeholder="ghp_…"></label></li>
        <li><label class="field"><span>3 · Contraseña para cifrar (la misma en todos tus aparatos)</span><input id="cloud-pass" type="password" autocomplete="new-password" minlength="8" placeholder="Mínimo 8 caracteres"></label>
          <span>Apúntala: sin ella nadie puede leer los datos de la nube, tampoco tú desde un aparato nuevo (los de este aparato no se pierden).</span></li>
      </ol>
      <div class="share-actions"><button type="button" class="btn btn-primary" id="cloud-on">☁️ Activar sincronización</button></div>
      <p class="small-muted" id="cloud-status" aria-live="polite"></p>`;
    paint();
    if(on){root.querySelector('#cloud-now').addEventListener('click',async()=>{const ok=await syncNow();if(ok)toast('☁ Sincronizado.');});
      root.querySelector('#cloud-off').addEventListener('click',()=>{if(!confirm('¿Desactivar la sincronización en este aparato? Tus datos se quedan aquí y en la nube; solo deja de sincronizarse este aparato.'))return;disable();mountSettings(root);toast('Sincronización desactivada en este aparato.');});}
    else root.querySelector('#cloud-on').addEventListener('click',async e=>{const btn=e.currentTarget;const st=root.querySelector('#cloud-status');btn.disabled=true;st.textContent='Conectando con GitHub…';
      try{const r=await enable(root.querySelector('#cloud-token').value,root.querySelector('#cloud-pass').value);toast(r.existed?'☁ Conectado: se han combinado tus datos con los de tu otro aparato.':'☁ Sincronización activada. Ahora actívala en tu otro aparato con la misma contraseña.');mountSettings(root);}
      catch(err){cfg=null;store();status={state:'off',at:null,msg:''};paint();st.textContent='⚠ '+err.message;btn.disabled=false;}});
  }
  /* 1.27.0 · Enlaces cortos del plan. El plan (ya comprimido) se cifra con una clave aleatoria de 128 bits que viaja SOLO en el enlace
     (nunca llega a GitHub) y se sube a un gist secreto aparte. Mismo enlace al actualizar el plan. La página del cliente lo descarga y lo descifra. */
  const b64u=buf=>b64(buf).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unb64u=s=>unb64(s.replace(/-/g,'+').replace(/_/g,'/'));
  const rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>'abcdefghijklmnopqrstuvwxyz0123456789'[x%36]).join('');
  async function publishPlan(code,planId){
    if(!cfg)throw new Error('La sincronización con GitHub no está activa.');
    if(!(crypto&&crypto.subtle))throw new Error('Este navegador no puede cifrar el enlace.');
    cfg.links=cfg.links||{};const L=cfg.links[planId]||{lid:rnd(8),key:b64u(crypto.getRandomValues(new Uint8Array(16)))};
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const k=await crypto.subtle.importKey('raw',unb64u(L.key),'AES-GCM',false,['encrypt']);
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(code));
    const content=JSON.stringify({app:'jr-nutricion-plan',v:1,iv:b64u(iv),data:b64u(ct)});const name=`p-${L.lid}.json`;
    let gid=cfg.linksGist;
    if(gid){const r=await gh('PATCH','/gists/'+gid,cfg.token,{files:{[name]:{content}}});if(!r)gid=null;}
    if(!gid){const r=await gh('POST','/gists',cfg.token,{description:'JR Nutrición · planes para clientes (cifrados)',public:false,files:{[name]:{content}}});if(!r||!r.id)throw new Error('GitHub no ha creado el archivo del enlace.');gid=r.id;cfg.linksGist=gid;}
    cfg.links[planId]=L;store();
    return `${gid}.${L.lid}.${L.key}`;
  }
  window.JRCloud={schedule,syncNow,mountSettings,publishPlan,enabled:()=>!!cfg,hasLink:id=>!!(cfg&&cfg.links&&cfg.links[id]),lastSync:()=>cfg&&cfg.lastSync||null,_seal:seal,_open:open};
  // Arranque: sincroniza al abrir, al volver a la app y al recuperar conexión; refresca el «hace X min».
  function start(){paint();if(!cfg)return;syncNow();
    document.addEventListener('visibilitychange',()=>{if(!cfg)return;if(document.visibilityState==='visible'){if(!cfg.lastSync||Date.now()-new Date(cfg.lastSync).getTime()>20000)syncNow();}else if(timer){clearTimeout(timer);syncNow();}});
    window.addEventListener('online',()=>schedule(1000));setInterval(paint,30000);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else setTimeout(start,0);
})();
