'use strict';
/* JR Training Performance · Página del cliente
   - Lee el plan del fragmento del enlace (#d=...), que nunca se envía al servidor que aloja la página.
     Admite enlaces v1 (un solo día), v2 (días, horas, ayuno, comidas libres, recetas) y v3 (además, kcal por alimento
     para compensar si te sales del plan, lista de la compra, revisión semanal y alternativa rápida).
   - Guarda los registros de peso y perímetros solo en el localStorage de este navegador y muestra su evolución.
   - Genera un mensaje con un código (JRREG.…) para que el cliente lo envíe a su entrenador.
   Todo lo que llega en el enlace se trata como dato no confiable: se valida y se muestra como texto. */
(function(){
  const MEASURES = (window.JRProgress && JRProgress.MEASURES) || {waist:'Cintura', hip:'Cadera', chest:'Pecho', arm:'Brazo (relajado)', thigh:'Muslo', calf:'Gemelo'};
  const LAST_PLAN_KEY = 'jr-cliente-ultimo-plan';
  const $ = (s, r=document) => r.querySelector(s);
  const el = (tag, props={}, children=[]) => { const n=document.createElement(tag); Object.assign(n, props); children.forEach(c=>{ if(c!==null&&c!==undefined) n.append(c); }); return n; };
  const fmt1 = n => new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(n);
  const str = (v, max=120) => String(v ?? '').slice(0, max);
  const num = (v, min, max) => { const n=Number(v); return v!==null && v!=='' && v!==undefined && Number.isFinite(n) && n>=min && n<=max ? n : null; };
  const hhmm = v => /^\d{2}:\d{2}$/.test(String(v||'')) ? String(v) : '';
  const store = {
    get(key, fallback){ try { const v=JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch(e){ return fallback; } },
    set(key, value){ try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch(e){ return false; } }
  };
  let swKey = null, swaps = [], doneKey = null, done = {}, rtKey = null, retos = {}, chKey = null, choices = {};
  let plan = null, logKey = null, entries = [], offKey = null, offplan = [], likesKey = null, likes = {g:[], sent:true}, toastTimer, activeDay = 0, dayInit = false;
  const CATS = new Set(['p','c','f','v','o','r']);
  const CAT_NAMES = {p:'Proteínas', c:'Hidratos', f:'Grasas', v:'Frutas y verduras', o:'Otros', r:'Recetas'};
  const DAYS = {MO:'lunes',TU:'martes',WE:'miércoles',TH:'jueves',FR:'viernes',SA:'sábado',SU:'domingo'};
  const DOW = {SU:0,MO:1,TU:2,WE:3,TH:4,FR:5,SA:6};

  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2800); }
  function todayISO(){ const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); }
  function dateES(iso){ const d=new Date(`${iso}T12:00:00`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-ES'); }
  function showError(msg){ const e=$('#error'); e.textContent=msg; e.classList.remove('hidden'); }

  /* ---------- Validación del plan recibido ---------- */
  /* item = [nombre, cantidad, unidad, kcal|null, categoría|null, ingredientes de receta|null] */
  /* Medida casera [singular, plural, g o ml por unidad, entera]; en enlaces antiguos se busca por nombre en la base JR. */
  const portion = (p, name) => { if(Array.isArray(p)&&p.length>=3){ const g=num(p[2],0.1,2000); const a=str(p[0],40), b=str(p[1],40); if(g!==null&&a) return [a, b||a, g, p[3]?1:0]; } const d=(window.JR_PORTIONS||{})[name]; return Array.isArray(d)?d:null; };
  const sub = arr => Array.isArray(arr) ? arr.slice(0,30).map(x=>Array.isArray(x)?[str(x[0],100), num(x[1],0,5000), x[2]==='ml'?'ml':'g', CATS.has(x[3])?x[3]:'o', portion(x[4], str(x[0],100))]:null).filter(x=>x&&x[0]&&x[1]!==null) : null;
  /* Enlace compacto (v4): reconstruye los alimentos de la base JR/BEDCA y las recetas de la biblioteca a partir de su código. */
  const CC = c => ({protein:'p',carb:'c',fat:'f',fruitveg:'v'}[c]||'o');
  let REF = null;
  const refs = () => {
    if(REF) return REF; const byName=new Map(), bedca=new Map(), rec=new Map();
    (window.JR_BASE_FOODS||[]).forEach(f=>byName.set(f[0],{n:f[0],k:f[2],pr:f[3],ch:f[4],fa:f[5],u:f[6]==='ml'?'ml':'g',c:CC(f[1])}));
    (window.BEDCA_FOODS||[]).forEach(f=>{const o={n:f[1],k:f[3],pr:f[4],ch:f[5],fa:f[6],u:'g',c:CC(f[2])};bedca.set(String(f[0]),o);if(!byName.has(f[1]))byName.set(f[1],o);});
    (window.JR_RECIPES||[]).forEach(r=>rec.set(r.id,r));
    return REF={byName,bedca,rec};
  };
  function recipeParts(id){
    const R=refs().rec.get(id); if(!R) return null;
    const parts=R.items.map(([n,g])=>{const f=refs().byName.get(n);return f?{f,g:Number(g)}:null;}); if(parts.some(x=>!x)) return null;
    const total=parts.reduce((a,x)=>a+x.g,0); return {R,parts,total,kcal:parts.reduce((a,x)=>a+x.f.k*x.g/100,0)};
  }
  function swapFood(ref){
    if(typeof ref!=='string') return null; let f=null;
    if(/^j\d+$/.test(ref)){ const b=(window.JR_BASE_FOODS||[])[Number(ref.slice(1))-1]; if(b) f=refs().byName.get(b[0]); }
    else if(/^b\d+$/.test(ref)) f=refs().bedca.get(ref.slice(1));
    if(!f || !['p','c','f','v'].includes(f.c)) return null;
    return {...f, ps:(window.JR_PORTIONS||{})[f.n]||null};
  }
  function expandRef(it){
    if(!Array.isArray(it)||it.length!==2||typeof it[0]!=='string') return it;
    const ref=it[0], q=Number(it[1]); if(!(q>0)) return null;
    if(/^j\d+$/.test(ref)){const f=(window.JR_BASE_FOODS||[])[Number(ref.slice(1))-1]; if(!f) return null;
      return [f[0], q, f[6]==='ml'?'ml':'g', Math.round(f[2]*q/100), CC(f[1]), null, (window.JR_PORTIONS||{})[f[0]]||null];}
    if(/^b\d+$/.test(ref)){const f=refs().bedca.get(ref.slice(1)); if(!f) return null; return [f.n, q, 'g', Math.round(f.k*q/100), f.c, null, (window.JR_PORTIONS||{})[f.n]||null];}
    if(/^r[\w-]+$/.test(ref)){const r=recipeParts(ref.slice(1)); if(!r) return null; const k=q/r.total;
      return [`🍳 ${r.R.name} (receta)`, q, 'g', Math.round(r.kcal*k), 'r', r.parts.map(x=>[x.f.n, Math.round(x.g*k*(x.g*k<10?10:1))/(x.g*k<10?10:1), x.f.u, x.f.c, (window.JR_PORTIONS||{})[x.f.n]||null]), null];}
    return it;
  }
  const items = arr => (Array.isArray(arr)?arr:[]).slice(0,30).map(expandRef).map(it=>Array.isArray(it)?[str(it[0],100), num(it[1],0,5000), it[2]==='ml'?'ml':'g', num(it[3],0,20000), CATS.has(it[4])?it[4]:null, sub(it[5]), portion(it[6], str(it[0],100))]:null).filter(it=>it&&it[0]&&it[1]!==null);
  const ptext = (spec, qty) => window.JRPortionText ? window.JRPortionText(spec, qty) : '';
  const qtyTxt = (qty, unit, spec) => { const p=ptext(spec, qty); return `${fmt1(qty)} ${unit}${p?` · ${p}`:''}`; };
  const meal = m => ({ n:str(m?.n,40)||'Comida', h:hhmm(m?.h), s:Number.isInteger(m?.s)?m.s:0,
    o:(Array.isArray(m?.o)?m.o:[]).slice(0,6).map(o=>({ i:items(o?.i), t:Array.isArray(o?.t)?o.t.map(x=>num(x,0,20000)):null, q:o?.q===1, n:str(o?.n,80) })) });
  function sanitizePlan(d){
    if(!d || d.t!=='plan' || !d.c || typeof d.c.id!=='string') return null;
    let days;
    if(d.v===1 && Array.isArray(d.m)) days=[{l:'', m:d.m.slice(0,12).map(meal)}];
    else if((d.v===2||d.v===3||d.v===4) && Array.isArray(d.d)) days=d.d.slice(0,7).map(x=>({l:str(x?.l,40), k:Array.isArray(x?.k)?x.k.map(v=>num(v,0,20000)):null, m:(Array.isArray(x?.m)?x.m:[]).slice(0,12).map(meal)}));
    else return null;
    if(!days.length) return null;
    return {
      coach:{n:str(d.coach?.n,60)||'Tu entrenador', ph:str(d.coach?.ph,15).replace(/\D/g,'')},
      c:{id:str(d.c.id,60), tok:str(d.c.tok,40), n:str(d.c.n,40)},
      p:{n:str(d.p?.n,90)||'Plan nutricional', no:str(d.p?.no,400), d:str(d.p?.d,10), u:str(d.p?.u,10)},
      ms:(Array.isArray(d.ms)?d.ms:[]).filter(k=>MEASURES[k]),
      mx:d.mx===1, days,
      cfg:{cp:[0,50,100].includes(d.cfg?.cp)?d.cfg.cp:50, rd:DAYS[d.cfg?.rd]?d.cfg.rd:'MO', rt:hhmm(d.cfg?.rt)||'09:00', au:/^(https:\/\/[^\s#]+|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[^\s#]*)$/.test(String(d.cfg?.au||''))?String(d.cfg.au).slice(0,200):''},
      // Historial que tiene el entrenador (solo para la gráfica): [id, fecha, peso, perímetros]
      h:Array.isArray(d.hc)&&/^\d{4}-\d{2}-\d{2}$/.test(String(d.hc[0]))&&Array.isArray(d.hc[1])
        ? d.hc[1].slice(-200).map(x=>{if(!Array.isArray(x))return null;const day=new Date(Date.parse(`${d.hc[0]}T00:00:00Z`)+Number(x[0])*86400000);if(Number.isNaN(day.getTime()))return null;const ds=day.toISOString().slice(0,10);
            return {i:`d:${ds}`, d:ds, w:x[1]===null?null:num(Number(x[1])/10,30,350), m:(x[2]&&typeof x[2]==='object')?Object.fromEntries(Object.keys(MEASURES).map(k=>[k,num(x[2][k],20,250)]).filter(([,v])=>v!==null)):{}, fromPlan:true};}).filter(x=>x&&(x.w!==null||Object.keys(x.m).length))
        : (Array.isArray(d.h)?d.h:[]).slice(-200).map(x=>Array.isArray(x)&&/^\d{4}-\d{2}-\d{2}$/.test(String(x[1]))?{i:str(x[0],50), d:String(x[1]), w:num(x[2],30,350), m:(x[3]&&typeof x[3]==='object')?Object.fromEntries(Object.keys(MEASURES).map(k=>[k,num(x[3][k],20,250)]).filter(([,v])=>v!==null)):{}, fromPlan:true}:null).filter(x=>x&&x.i&&(x.w!==null||Object.keys(x.m).length)),
      f:d.f&&typeof d.f==='object'?{l:str(d.f.l,60), s:hhmm(d.f.s), e:hhmm(d.f.e), no:str(d.f.no,200)}:null,
      fm:(Array.isArray(d.fm)?d.fm:[]).slice(0,10).map(x=>({n:str(x?.n,50)||'Comida libre', w:str(x?.w,60), x:Math.min(7,Math.max(1,Math.round(Number(x?.x))||1)), r:str(x?.r,40), no:str(x?.no,200)})),
      sp:(Array.isArray(d.sp)?d.sp:[]).slice(0,20).map(x=>({n:str(x?.n,90), a:num(x?.a,0,5000), u:str(x?.u,10), t:str(x?.t,140), d:str(x?.d,40), no:str(x?.no,200), pk:num(x?.pk,0,50)})).filter(x=>x.n),
      ch:str(d.ch,20),
      // 1.29.0: alimentos que el entrenador permite como cambio (ya sin los excluidos de la ficha) y rendimiento crudo→cocinado.
      sw:(Array.isArray(d.sw)?d.sw:[]).slice(0,200).map(swapFood).filter(Boolean),
      yl:Object.fromEntries((d.yl&&typeof d.yl==='object'?Object.entries(d.yl):[]).slice(0,200).map(([k,v])=>[str(k,100),num(v,0.2,6)]).filter(([k,v])=>k&&v!==null)),
      cut:(d.cut&&num(d.cut.c,30,200)!==null&&!Number.isNaN(new Date(d.cut.w).getTime()))?{c:num(d.cut.c,30,200), w:str(d.cut.w,16), f:str(d.cut.f,16)}:null,
      rc:(Array.isArray(d.rc)?d.rc:[]).slice(0,200).map(r=>{
        if(r&&typeof r.r==='string'){const x=recipeParts(r.r); const g=num(r.g,1,5000); if(!x||g===null) return null; const k=g/x.total;
          r={n:`${x.R.name} · ${Math.round(g)} g`, i:x.parts.map(p=>[p.f.n, Math.round(p.g*k*(p.g*k<10?10:1))/(p.g*k<10?10:1), p.f.u]), no:`≈ ${fmt1(g/x.total)} ración(es) · En: ${str(r.w,300)}\nIngredientes pesados en crudo.\n${x.R.steps.map((t,j)=>`${j+1}. ${t}`).join('\n')}`};}
        return r;}).filter(Boolean).map(r=>({n:str(r?.n,100), i:items(r?.i), w:num(r?.w,1,20000), po:num(r?.po,1,50), no:str(r?.no,1000)})).filter(r=>r.n)
    };
  }

  /* Enlace corto (#s=gist.id.clave): el plan está cifrado en un gist secreto del entrenador; la clave solo viaja en el enlace. */
  async function fetchShared(s){
    const m = /^([0-9a-f]{20,40})\.([a-z0-9]{8})\.([A-Za-z0-9_-]{22})$/.exec(String(s));
    if(!m) throw new Error('El enlace está incompleto. Ábrelo entero o pide a tu entrenador que te lo reenvíe.');
    if(!(window.crypto && crypto.subtle)) throw new Error('Este navegador no puede abrir el plan. Usa Chrome o Safari actualizados.');
    let res; try { res = await fetch('https://api.github.com/gists/'+m[1], {cache:'no-store', headers:{Accept:'application/vnd.github+json'}}); }
    catch(e){ throw new Error('No hay conexión para descargar tu plan. Inténtalo cuando tengas internet.'); }
    if(res.status===403 || res.status===429) throw new Error('Demasiadas consultas seguidas. Inténtalo de nuevo en unos minutos.');
    if(!res.ok) throw new Error('No se encuentra tu plan (el entrenador puede haber cambiado el enlace). Pídele que te lo reenvíe.');
    const g = await res.json(); const f = g && g.files && g.files['p-'+m[2]+'.json'];
    if(!f || typeof f.content!=='string') throw new Error('No se encuentra tu plan. Pide a tu entrenador que te lo reenvíe.');
    const unb = t => Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
    try {
      const p = JSON.parse(f.content);
      const k = await crypto.subtle.importKey('raw', unb(m[3]), 'AES-GCM', false, ['decrypt']);
      const bytes = await crypto.subtle.decrypt({name:'AES-GCM', iv:unb(p.iv)}, k, unb(p.data));
      return new TextDecoder().decode(bytes);
    } catch(e){ throw new Error('El enlace no es válido (la clave no coincide). Pide a tu entrenador que te lo reenvíe.'); }
  }
  async function loadPlan(){
    const params = new URLSearchParams(location.hash.slice(1));
    let code = params.get(JRCodec.PLAN_PARAM);
    const shared = params.get('s'); let sharedErr = '';
    if(!code && shared){ try { code = await fetchShared(shared); } catch(e){ sharedErr = e.message || ''; code = null; } }
    if(!code){ code = store.get(LAST_PLAN_KEY, null); if(code && sharedErr) setTimeout(()=>toast('No se pudo actualizar el plan: se muestra la última copia guardada en este móvil.'),600); }
    if(!code){ showError(sharedErr || 'No se ha encontrado ningún plan. Abre el enlace completo que te ha enviado tu entrenador.'); return false; }
    try { plan = sanitizePlan(await JRCodec.decode(code)); } catch(e){ plan = null; }
    if(!plan){ showError('El enlace está incompleto o dañado. Pide a tu entrenador que te lo envíe de nuevo y ábrelo completo.'); return false; }
    store.set(LAST_PLAN_KEY, code);
    logKey = `jr-cliente-registros-${plan.c.id}`;
    entries = (store.get(logKey, []) || []).filter(e=>e && /^\d{4}-\d{2}-\d{2}$/.test(e.d));
    offKey = `jr-cliente-fuera-${plan.c.id}`;
    offplan = (store.get(offKey, []) || []).filter(x=>x && /^\d{4}-\d{2}-\d{2}$/.test(x.d));
    swKey = `jr-cliente-cambios-${plan.c.id}`; swaps = (store.get(swKey, [])||[]).filter(x=>x&&typeof x.k==='string'&&x.to&&typeof x.to.n==='string');
    // 1.36.0: opción elegida por el cliente en cada comida de cada día; se guarda en este móvil para este plan.
    chKey = `jr-cliente-opciones-${plan.c.id}`; { const c=store.get(chKey,null); choices = c&&c.p===plan.p.d+plan.p.n&&c.s&&typeof c.s==='object'?c.s:{}; }
    rtKey = `jr-cliente-retos-${plan.c.id}`; { const r=store.get(rtKey, {}); retos = r&&typeof r==='object'&&!Array.isArray(r)?r:{}; }
    doneKey = `jr-cliente-hechas-${plan.c.id}`; const dn = store.get(doneKey, {}); done = dn&&typeof dn==='object'&&!Array.isArray(dn)?dn:{};
    applySwaps();
    likesKey = `jr-cliente-gustos-${plan.c.id}`;
    const lk = store.get(likesKey, null);
    likes = {g:Array.isArray(lk?.g)?lk.g.filter(t=>typeof t==='string'&&t.trim()).slice(0,40):[], sent:lk?lk.sent!==false:true};
    return true;
  }

  /* ---------- Plan ---------- */
  function renderHeader(){
    $('#coach-name').textContent = plan.coach.n;
    $('#hello').textContent = plan.c.n ? `Hola, ${plan.c.n}` : 'Tu plan nutricional';
    $('#plan-meta').textContent = `${plan.p.n}${plan.p.u?` · actualizado el ${dateES(plan.p.u)}`:''}`;
    document.title = `${plan.p.n} · ${plan.coach.n}`;
    if(plan.p.no){ const n=$('#plan-notes'); n.textContent=''; n.append(el('strong',{textContent:'Notas: '}), plan.p.no); n.classList.remove('hidden'); }
    if(plan.f && plan.f.s && plan.f.e){
      const box=$('#fasting'); box.textContent='';
      box.append(el('strong',{textContent:`⏱ Ayuno intermitente · ${plan.f.l}`}), el('p',{textContent:`Come entre las ${plan.f.s} y las ${plan.f.e}. Fuera de ese horario, solo bebidas sin calorías.`}));
      if(plan.f.no) box.append(el('p',{textContent:plan.f.no}));
      box.classList.remove('hidden');
    }
  }
  /* ================= CAMBIAR UN ALIMENTO (1.29.0) =================
     Solo entre los alimentos que permite el entrenador (sin sus excluidos, alérgenos ni «no le gusta»).
     La cantidad iguala el nutriente principal del grupo; las kcal y el resto pueden variar: se avisa y el entrenador lo ve. */
  const MAIN = {p:['pr','proteína'], c:['ch','hidratos'], f:['fa','grasa'], v:['k','kcal']};
  const MIN100 = {pr:5, ch:5, fa:3, k:5};
  function applySwaps(){
    swaps.forEach(x=>{ const [di,mi,oi,ii]=x.k.split('|').map(Number); const it=plan.days[di]?.m[mi]?.o[oi]?.i[ii];
      if(!it || it[0]!==x.from) return; const t=x.to;
      plan.days[di].m[mi].o[oi].i[ii]=[t.n, x.tq, t.u, Math.round(t.k*x.tq/100), t.c, null, t.ps||null, {from:x.from, fq:x.fq}]; });
  }
  function swapOptions(it){
    const cat=it[4]; const main=MAIN[cat]; if(!main || !plan.sw.length) return [];
    const orig=refs().byName.get(it[0]); const key=orig?main[0]:'k';
    const target = key==='k' ? (orig?orig.k*it[1]/100:it[3]) : orig[key]*it[1]/100; if(!(target>0)) return [];
    return plan.sw.filter(f=>f.c===cat && f.n!==it[0] && f[key]>=MIN100[key]).map(f=>{ const q=Math.min(1500, Math.max(5, Math.round(target/(f[key]/100)/5)*5));
      return {f, q, dk:Math.round(f.k*q/100-(orig?orig.k*it[1]/100:it[3]||0)), by:key==='k'?'kcal':main[1]}; }).sort((a,b)=>Math.abs(a.dk)-Math.abs(b.dk));
  }
  async function reloadPlanView(){ await loadPlan(); renderMeals(); }
  function openSwap(li, it, k){
    const open=li.nextElementSibling; if(open && open.classList.contains('swap-box')){ open.remove(); return; }
    document.querySelectorAll('.swap-box').forEach(b=>b.remove());
    const opts=swapOptions(it); const box=el('li',{className:'swap-box'});
    if(!opts.length){ box.append(el('p',{className:'fine',textContent:'No hay cambios disponibles para este alimento. Pregunta a tu entrenador.'})); li.after(box); return; }
    box.append(el('p',{className:'fine',textContent:`Cambiar ${it[0]} por… (misma cantidad de ${opts[0].by}). Es orientativo: las kcal y otros nutrientes pueden variar y tu entrenador verá el cambio cuando le envíes tu registro.`}));
    const list=el('div',{className:'swap-list'});
    opts.slice(0,14).forEach(o=>{ const b=el('button',{type:'button',className:'swap-opt'},[el('span',{textContent:o.f.n}), el('small',{textContent:`${qtyTxt(o.q,o.f.u,o.f.ps)} · ${o.dk>0?'+':''}${o.dk} kcal`})]);
      b.addEventListener('click',async()=>{ swaps=swaps.filter(x=>x.k!==k); swaps.push({k, from:it[0], fq:it[1], to:{n:o.f.n,u:o.f.u,k:o.f.k,c:o.f.c,ps:o.f.ps}, tq:o.q, d:todayISO(), sent:false}); store.set(swKey,swaps); await reloadPlanView(); updateSend(); toast(`Cambiado: ${o.f.n}.`); });
      list.append(b); });
    box.append(list); li.after(box);
  }
  /* ================= COMIDAS HECHAS (1.29.0) ================= */
  function toggleDone(di, name, btn){
    const t=todayISO(); const rec=done[t]&&done[t].d===di?done[t]:{d:di,m:[]};
    rec.m = rec.m.includes(name) ? rec.m.filter(n=>n!==name) : [...rec.m, name]; rec.sent=false; done[t]=rec;
    Object.keys(done).sort().slice(0,-60).forEach(k=>delete done[k]); store.set(doneKey, done);
    const on=rec.m.includes(name); btn.classList.toggle('on',on); btn.textContent=on?'✓ Hecha':'Marcar hecha'; btn.setAttribute('aria-pressed',String(on));
    autoPlanChallenge(t, di); renderMeals(); updateSend();
  }
  // 1.35.0: con el reto «Plan completo», el día se marca solo al tener todas las comidas del día hechas.
  function autoPlanChallenge(t, di){
    const cur=currentChallenge(); if(!cur) return; let r=retos[cur.wk]; const id=r&&r.id||cur.c.id; if(id!=='plan') return;
    if(!r||r.id!=='plan') r={id:'plan',d:[]}; const all=(done[t]?.m.length||0)>=(plan.days[di]?.m.length||1);
    const had=r.d.includes(t); if(all&&!had) r.d=[...r.d,t].sort(); else if(!all&&had) r.d=r.d.filter(x=>x!==t); else return;
    retos[cur.wk]=r; store.set(rtKey,retos); if(all&&r.d.length===(cur.c.goal||window.JR_CHALLENGE_GOAL||5)) celebrate('🏆 ¡Reto «Plan completo» superado!');
  }
  function adherence(days=7){
    const out=[]; const base=new Date(`${todayISO()}T12:00:00`);
    for(let i=0;i<days;i++){ const d=new Date(base); d.setDate(d.getDate()-i); const k=d.toISOString().slice(0,10); const r=done[k]; if(!r) continue;
      const total=plan.days[r.d]?.m.length||0; if(total) out.push([k, Math.min(r.m.length,total), total]); }
    return out;
  }
  // 1.34.0: reto semanal (lista y rotación en guias.js). El entrenador puede fijar uno (plan.ch) o quitarlos ('none').
  function currentChallenge(){
    const L=window.JR_CHALLENGES||[]; if(!L.length||plan.ch==='none') return null;
    const wk=window.JR_WEEK_KEY(); const fixed=L.find(x=>x.id===plan.ch); return {wk, c: fixed||window.JR_CHALLENGE_AUTO(wk)};
  }
  function challengeLog(){
    return Object.entries(retos).sort(([a],[b])=>a.localeCompare(b)).slice(-6).map(([w,r])=>[w, r.id, (r.d||[]).length]);
  }
  function renderChallenge(){
    const box=$('#challenge'); if(!box) return; box.textContent=''; const cur=currentChallenge();
    if(!cur){ box.classList.add('hidden'); return; } box.classList.remove('hidden');
    let {wk,c}=cur; const L=window.JR_CHALLENGES; const fixed=!!L.find(x=>x.id===plan.ch);
    // 1.35.0: si el entrenador no ha fijado uno, el cliente puede elegir otro reto esta semana (se guarda en retos[wk].id).
    if(!fixed&&retos[wk]&&L.find(x=>x.id===retos[wk].id)) c=L.find(x=>x.id===retos[wk].id);
    let r=retos[wk]; if(!r||r.id!==c.id){ r={id:c.id,d:[]}; }
    const goal=c.goal||window.JR_CHALLENGE_GOAL||5; const n=r.d.length;
    box.append(el('h3',{textContent:`🎯 Reto de la semana: ${c.icon} ${c.title}`}), el('p',{className:'fine',textContent:c.how+(c.src?` (${c.src})`:'')}));
    const row=el('div',{className:'rt-days'}); const base=new Date(`${wk}T12:00:00`); const today=todayISO();
    ['L','M','X','J','V','S','D'].forEach((lab,i)=>{ const d=new Date(base); d.setDate(d.getDate()+i); const k=d.toISOString().slice(0,10); const on=r.d.includes(k); const future=k>today;
      const b=el('button',{type:'button',className:'rt-day'+(on?' on':'')+(k===today?' today':''),textContent:on?'✓':lab,disabled:future}); b.setAttribute('aria-pressed',String(on)); b.setAttribute('aria-label',`${lab} ${k}${on?' cumplido':''}`);
      b.addEventListener('click',()=>{ const rr=retos[wk]&&retos[wk].id===c.id?retos[wk]:{id:c.id,d:[]}; const wasWon=rr.d.length>=goal; rr.d=rr.d.includes(k)?rr.d.filter(x=>x!==k):[...rr.d,k].sort(); retos[wk]=rr;
        Object.keys(retos).sort().slice(0,-12).forEach(x=>delete retos[x]); if(!store.set(rtKey,retos)) toast('No se ha podido guardar en este navegador.'); renderChallenge(); renderWeek(); updateSend(); if(!wasWon&&rr.d.length>=goal) celebrate(`🏆 ¡Reto «${c.title}» superado!`); });
      row.append(b); });
    box.append(row, el('p',{className:'rt-status'+(n>=goal?' won':''),textContent: n>=goal?`🏆 ¡Reto superado! ${n} de 7 días.`:`${n} de 7 días · te faltan ${goal-n} para superarlo (${goal} de 7).`}));
    // Logros: semanas superadas y racha (semanas seguidas superando el reto, contando hasta la anterior si esta aún no está).
    const st=challengeStats(); if(st.total){ const parts=[`🏅 ${st.total} reto${st.total===1?'':'s'} superado${st.total===1?'':'s'}`]; if(st.streak>=2) parts.push(`🔥 racha de ${st.streak} semanas`);
      box.append(el('p',{className:'rt-badges',textContent:parts.join(' · ')})); const bd=BADGES.filter(x=>x.ok(st)); if(bd.length) box.append(el('div',{className:'rt-medals'},bd.map(x=>el('span',{className:'rt-medal',title:x.t,textContent:`${x.i} ${x.t}`})))); }
    if(!fixed){ const det=el('details',{className:'rt-change'}); det.append(el('summary',{textContent:'Elegir otro reto esta semana'}));
      const sel=el('select'); sel.setAttribute('aria-label','Reto de esta semana'); L.forEach(x=>sel.append(el('option',{value:x.id,textContent:`${x.icon} ${x.title}`,selected:x.id===c.id})));
      sel.addEventListener('change',()=>{ const nx=L.find(x=>x.id===sel.value); if(!nx) return; if(r.d.length&&!confirm('Cambiar de reto borra los días marcados de esta semana. ¿Seguir?')){ sel.value=c.id; return; }
        retos[wk]={id:nx.id,d:[]}; store.set(rtKey,retos); renderChallenge(); renderWeek(); updateSend(); });
      det.append(sel); box.append(det); }
  }
  const BADGES=[{i:'🥉',t:'Primer reto',ok:s=>s.total>=1},{i:'🥈',t:'5 retos',ok:s=>s.total>=5},{i:'🥇',t:'10 retos',ok:s=>s.total>=10},{i:'🔥',t:'3 semanas seguidas',ok:s=>s.best>=3},{i:'💎',t:'8 semanas seguidas',ok:s=>s.best>=8}];
  function challengeStats(){
    const L=window.JR_CHALLENGES||[]; const won=w=>{ const r=retos[w]; if(!r) return false; const c=L.find(x=>x.id===r.id); return (r.d||[]).length>=((c&&c.goal)||window.JR_CHALLENGE_GOAL||5); };
    const weeks=Object.keys(retos).sort(); const total=weeks.filter(won).length;
    let best=0,run=0,prev=null; weeks.forEach(w=>{ const consecutive=prev&&(new Date(`${w}T12:00:00`)-new Date(`${prev}T12:00:00`))/864e5===7; if(won(w)){ run=consecutive&&run?run+1:1; best=Math.max(best,run);} else run=0; prev=w; });
    let streak=0; const d=new Date(`${window.JR_WEEK_KEY()}T12:00:00`); if(!won(window.JR_WEEK_KEY())) d.setDate(d.getDate()-7);
    while(won(d.toISOString().slice(0,10))){ streak++; d.setDate(d.getDate()-7); }
    return {total,best,streak};
  }
  function celebrate(msg){ toast(msg); const fx=el('div',{className:'confetti',textContent:'🎉'}); document.body.append(fx); setTimeout(()=>fx.remove(),1600); try{ navigator.vibrate&&navigator.vibrate([60,40,60]); }catch(e){} }
  // 1.35.0: «Ahora toca» (siguiente comida del día que se ve, por hora) y «Tu semana» (resumen de lunes a hoy).
  function renderNow(){
    const box=$('#now-next'); if(!box) return; box.textContent=''; const day=plan.days[activeDay]; if(!day){ box.classList.add('hidden'); return; }
    const now=new Date(); const mins=now.getHours()*60+now.getMinutes(); const t=todayISO(); const toM=h=>{ const [a,b]=String(h).split(':').map(Number); return a*60+b; };
    const pend=day.m.map((m,mi)=>({m,mi})).filter(({m})=>m.h&&!(done[t]&&done[t].d===activeDay&&done[t].m.includes(m.n)));
    if(!pend.length){ box.classList.add('hidden'); return; }
    // La comida «actual» es la última cuya hora ya pasó (margen de 90 min); si no, la próxima.
    const late=pend.filter(({m})=>toM(m.h)<=mins&&mins-toM(m.h)<=90).pop(); const next=pend.find(({m})=>toM(m.h)>mins); const pick=late||next;
    if(!pick){ box.classList.add('hidden'); return; }
    const diff=toM(pick.m.h)-mins; const when= late?'Ahora toca':diff<=60?`En ${diff} min`:`Próxima, a las ${pick.m.h}`;
    const go=el('button',{type:'button',className:'btn',textContent:'Ver comida'}); go.addEventListener('click',()=>{ const c=document.getElementById(`meal-${activeDay}-${pick.mi}`); if(c){ c.scrollIntoView({behavior:'smooth',block:'start'}); c.classList.add('flash'); setTimeout(()=>c.classList.remove('flash'),1500);} });
    box.append(el('div',{},[el('strong',{textContent:`⏰ ${when}: `}),document.createTextNode(`${pick.m.n}${late?` (${pick.m.h})`:''}`)]), go); box.classList.remove('hidden');
  }
  function renderWeek(){
    const box=$('#my-week'); if(!box) return; box.textContent=''; const wk=window.JR_WEEK_KEY?window.JR_WEEK_KEY():null; if(!wk){ box.classList.add('hidden'); return; }
    const today=todayISO(); let a=0,b=0,days=0; const base=new Date(`${wk}T12:00:00`);
    for(let i=0;i<7;i++){ const d=new Date(base); d.setDate(d.getDate()+i); const k=d.toISOString().slice(0,10); if(k>today) break; const r=done[k]; if(r){ const tot=plan.days[r.d]?.m.length||0; if(tot){ a+=Math.min(r.m.length,tot); b+=tot; days++; } } }
    const ws=entries.filter(e=>typeof e.w==='number').sort((x,y)=>`${x.d}${x.t||''}`.localeCompare(`${y.d}${y.t||''}`)); const last=ws.at(-1); const prevW=last?ws.filter(e=>e.d<wk).at(-1):null;
    const cur=currentChallenge(); const rr=cur?(retos[cur.wk]||{id:cur.c.id,d:[]}):null; const rc=rr&&(window.JR_CHALLENGES||[]).find(x=>x.id===rr.id);
    const items=[];
    items.push(`✅ Comidas hechas: ${b?`${Math.round(a*100/b)} % (${days} día${days===1?'':'s'})`:'aún ninguna'}`);
    if(rc) items.push(`🎯 Reto: ${rr.d.length}/${rc.goal||window.JR_CHALLENGE_GOAL||5}`);
    if(last&&last.d>=wk) items.push(`⚖️ ${fmt1(last.w)} kg${prevW?` (${last.w-prevW.w>=0?'+':''}${fmt1(last.w-prevW.w)} kg)`:''}`);
    else items.push('⚖️ Sin pesarte esta semana');
    if(offplan.some(x=>x.d>=wk)) items.push(`🍔 ${offplan.filter(x=>x.d>=wk).length} fuera del plan`);
    box.append(el('h3',{textContent:'📅 Tu semana'}), el('ul',{className:'wk-list'},items.map(t=>el('li',{textContent:t}))));
    box.classList.remove('hidden');
  }
  function renderDoneSummary(){
    const box=$('#done-summary'); if(!box) return; box.textContent='';
    const t=todayISO(); const today=done[t]; const wk=adherence(7); const a=wk.reduce((x,r)=>x+r[1],0), b=wk.reduce((x,r)=>x+r[2],0);
    const todayTxt = today ? `Hoy: ${today.m.length} de ${plan.days[today.d]?.m.length||0} comidas hechas.` : 'Hoy aún no has marcado ninguna comida.';
    box.append(el('strong',{textContent:'✅ Comidas hechas'}), el('span',{textContent:` ${todayTxt}${b?` Últimos 7 días: ${Math.round(a*100/b)} % (${wk.length} día${wk.length===1?'':'s'} marcados).`:''}`}));
    box.classList.remove('hidden');
  }
  function mealCard(m, di=0, mi=0){
    const card = el('article',{className:'meal',id:`meal-${di}-${mi}`});
    const t=todayISO(); const isDone=!!(done[t]&&done[t].d===di&&done[t].m.includes(m.n));
    const doneBtn=el('button',{type:'button',className:'done-btn'+(isDone?' on':''),textContent:isDone?'✓ Hecha':'Marcar hecha'}); doneBtn.setAttribute('aria-pressed',String(isDone));
    doneBtn.title='Marca las comidas que has hecho hoy: tu entrenador verá tu cumplimiento';
    doneBtn.addEventListener('click',()=>toggleDone(di, m.n, doneBtn));
    card.classList.toggle('is-done',isDone);
    card.append(el('div',{className:'meal-head'},[el('h3',{textContent:m.n}), m.h?el('span',{className:'time',textContent:m.h}):null, doneBtn]));
    if(!m.o.length) return card;
    const selected = Math.min(Math.max(m.s,0), m.o.length-1);
    const ck=`${di}|${mi}`; const chosen = Number.isInteger(choices[ck])&&choices[ck]<m.o.length ? choices[ck] : selected;
    const chips = el('div',{className:'chips',role:'group'}); chips.setAttribute('aria-label',`Opciones de ${m.n}`);
    const panels = m.o.map((o, oi)=>{
      const name = o.q ? '⚡ Rápida' : `Opción ${oi+1}`;
      const panel = el('div',{className:'option'+(oi===chosen?'':' hidden')}); panel.dataset.label = `${name}${o.q?' (sin cocinar / para llevar)':''}${oi===selected?' · Recomendada':''}`;
      if(o.q) panel.append(el('p',{className:'quick-hint',textContent:'Opción rápida: sin cocinar o para llevar, con los mismos objetivos.'}));
      if(o.n) panel.append(el('p',{className:'dish-name',textContent:`🍽 ${o.n}`}));
      const ul = el('ul'); o.i.forEach((it, ii)=>{ const [name, qty, unit, , cat, , spec, sw]=it; const k=`${di}|${mi}|${oi}|${ii}`;
        const nameBox=el('span',{},[document.createTextNode(name)]);
        if(sw){ const undo=el('button',{type:'button',className:'link-btn',textContent:'deshacer'}); undo.addEventListener('click',async()=>{ swaps=swaps.filter(x=>x.k!==k); store.set(swKey,swaps); await reloadPlanView(); updateSend(); });
          nameBox.append(el('small',{className:'swap-tag',textContent:` 🔄 en lugar de ${sw.from} (${fmt1(sw.fq)} ${unit==='ml'?'ml':'g'}) `}), undo); }
        const li=el('li',{},[nameBox, el('span',{className:'qty',textContent:qtyTxt(qty, unit, spec)})]);
        // 1.36.0: si es una receta, sus ingredientes (ya escalados a esta cantidad) se pueden ver aquí mismo.
        const rec=/^🍳 /.test(name)?recipeFor(name, qty):null;
        if(rec){ const det=el('details',{className:'inline-recipe'}); det.append(el('summary',{textContent:'📖 Ver ingredientes y cómo hacerla'}), el('ul',{},rec.i.map(([n,q,u])=>el('li',{textContent:`${n}: ${fmt1(q)} ${u}`})))); if(rec.no) det.append(el('p',{className:'fine',textContent:rec.no.replace(/^≈[^\n]*\n?/,'')}));
          li.append(det); }
        if(!sw && plan.sw.length && MAIN[cat]){ const b=el('button',{type:'button',className:'swap-btn',textContent:'⇄',title:'Cambiar por otro alimento'}); b.setAttribute('aria-label',`Cambiar ${name}`); b.addEventListener('click',()=>openSwap(li, it, k)); li.append(b); }
        ul.append(li); });
      panel.append(ul);
      if(plan.mx && o.t && o.t.every(x=>x!==null)) panel.append(el('div',{className:'totals',textContent:`${fmt1(o.t[0])} kcal · Proteína ${fmt1(o.t[1])} g · Hidratos ${fmt1(o.t[2])} g · Grasas ${fmt1(o.t[3])} g`}));
      const chip = el('button',{type:'button',className:'chip'+(oi===chosen?' active':'')+(o.q?' quick':''),textContent:`${name}${oi===selected?' ★':''}`});
      chip.setAttribute('aria-pressed', String(oi===chosen)); chip.title = oi===selected ? 'Recomendada por tu entrenador' : '';
      chip.addEventListener('click',()=>{ panels.forEach((p,i)=>p.classList.toggle('hidden',i!==oi)); [...chips.children].forEach((c,i)=>{ c.classList.toggle('active',i===oi); c.setAttribute('aria-pressed',String(i===oi)); });
        if(oi===selected) delete choices[ck]; else choices[ck]=oi; store.set(chKey,{p:plan.p.d+plan.p.n,s:choices}); });
      chips.append(chip); return panel;
    });
    card.append(chips, ...panels);
    return card;
  }
  function recipeFor(name, qty){
    const base=String(name).replace(/^🍳 /,'').replace(/ \(receta\)$/,'').trim();
    return plan.rc.find(r=>{ const m=/^(.*) · (\d+) g$/.exec(r.n); return m&&m[1].trim()===base&&Math.abs(Number(m[2])-qty)<=1; })
        || plan.rc.find(r=>r.n.startsWith(base+' · '));
  }
  function renderMeals(){
    const wrap = $('#meals'); wrap.textContent='';
    // Plan semanal (7 días que empiezan en «Lunes»): se abre el día de hoy la primera vez.
    if(!dayInit){ dayInit=true; if(plan.days.length===7 && /^Lunes/.test(plan.days[0].l||'')) activeDay=(new Date().getDay()+6)%7; }
    plan.days.forEach((day, di)=>{
      const block = el('div',{className:'day-block'+(di===activeDay?'':' hidden')});
      if(day.l) block.append(el('h2',{className:'day-title',textContent:day.l}));
      day.m.forEach((m,mi)=>block.append(mealCard(m, di, mi)));
      wrap.append(block);
    });
    renderDoneSummary(); renderChallenge(); renderNow(); renderWeek();
    const sw = $('#day-switch');
    if(plan.days.length>1){
      sw.textContent='';
      plan.days.forEach((day, di)=>{
        const b = el('button',{type:'button',className:'day-btn'+(di===activeDay?' active':'')},[day.l||`Día ${di+1}`, el('small',{textContent:`${day.m.length} comidas`})]);
        b.setAttribute('aria-pressed', String(di===activeDay));
        b.addEventListener('click',()=>{ activeDay=di; [...sw.children].forEach((c,i)=>{ c.classList.toggle('active',i===di); c.setAttribute('aria-pressed',String(i===di)); }); [...wrap.children].forEach((blk,i)=>blk.classList.toggle('hidden',i!==di)); });
        sw.append(b);
      });
      sw.classList.remove('hidden');
    }
  }
  function renderExtras(){
    const free = $('#free-meals'); free.textContent='';
    plan.fm.forEach(f=>{
      const card = el('div',{className:'card free'},[el('h3',{textContent:`🍕 ${f.n}`}), el('p',{textContent:[f.w, `${f.x} ${f.x>1?'veces':'vez'} por semana`, f.r?`en lugar de ${f.r}`:''].filter(Boolean).join(' · ')})]);
      if(f.no) card.append(el('p',{textContent:f.no}));
      free.append(card);
    });
    const sb = $('#supplements'); sb.textContent='';
    if(plan.sp.length){
      const card = el('div',{className:'card supp-card'},[el('h3',{textContent:'💊 Suplementación'})]);
      const ul = el('ul',{className:'supp-list'});
      plan.sp.forEach(x=>{ const li=el('li'); li.append(el('strong',{textContent:x.n}), x.a!==null?el('span',{className:'qty',textContent:` ${fmt1(x.a)} ${x.u}`}):null);
        const meta=[x.pk?`${fmt1(x.pk)} ${x.u} por kg de peso`:'',x.t,x.d].filter(Boolean).join(' · '); if(meta) li.append(el('small',{textContent:meta})); if(x.no) li.append(el('small',{textContent:x.no})); ul.append(li); });
      card.append(ul, el('p',{className:'fine',textContent:'Pauta de tu entrenador. Usa productos de calidad y, si compites con controles antidopaje, con certificación de terceros. Consulta si tienes alguna condición de salud.'}));
      sb.append(card);
    }
    const rc = $('#recipes'); rc.textContent='';
    plan.rc.forEach(r=>{
      const d = el('details',{className:'card recipe'}); d.append(el('summary',{textContent:`🍳 Receta: ${r.n}`}));
      const ul = el('ul'); r.i.forEach(([n,q,u])=>ul.append(el('li',{textContent:`${n}: ${fmt1(q)} ${u}`}))); d.append(ul);
      if(r.w) d.append(el('p',{textContent:`Peso final cocinado: ${fmt1(r.w)} g${r.po?` · ${r.po} raciones`:''}`}));
      if(r.no) d.append(el('p',{textContent:r.no}));
      rc.append(d);
    });
  }

  /* ---------- Registro y progreso ---------- */
  function renderMeasureFields(){
    const box = $('#measure-fields'); box.textContent='';
    plan.ms.forEach(k=>{
      const input = el('input',{type:'text',name:`m_${k}`,placeholder:'cm',autocomplete:'off'}); input.inputMode='decimal';
      box.append(el('label',{className:'field'},[el('span',{textContent:`${MEASURES[k]} (cm)`}), input]));
    });
    if(!plan.ms.length) box.classList.add('hidden');
    if(window.JRProgress) JRProgress.renderGuide($('#guide'), plan.ms);
  }
  function renderProgress(){
    // La gráfica une lo guardado en este móvil con el historial que ya tiene el entrenador (sin duplicar).
    const ids=new Set(entries.map(e=>e.i)), days=new Set(entries.map(e=>e.d)); const all=[...entries, ...(plan.h||[]).filter(x=>!ids.has(x.i)&&!(x.fromPlan&&String(x.i).startsWith('d:')&&days.has(x.d)))];
    if(window.JRProgress) JRProgress.renderProgress($('#progress'), all, {emptyClass:'fine', refLines: plan.cut?[{v:plan.cut.c,label:`${fmt1(plan.cut.c)} kg`}]:[]});
    if(window.JRProgress && JRProgress.renderInsights && $('#insights')) JRProgress.renderInsights($('#insights'), {entries:all, offplan, who:'client', emptyClass:'fine'});
  }
  const fmtWhen = t => new Date(t).toLocaleString('es-ES',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  function renderCut(){
    const W = window.JRGuides && JRGuides.WEIGHT_CUT; if(!plan.cut || !W) return;
    $('#cut-fields').classList.remove('hidden');
    W.urine.forEach(([v,l])=>$('#urine-select').append(el('option',{value:String(v),textContent:`${v} · ${l}`})));
    W.feelings.forEach(([v,l])=>$('#feel-select').append(el('option',{value:String(v),textContent:l})));
    const card = $('#cut-card'); card.textContent=''; card.classList.remove('hidden');
    const wi = new Date(plan.cut.w).getTime(); const hours = Math.round((wi-Date.now())/3600000);
    card.append(el('h2',{textContent:`🥊 Corte de peso · categoría ${fmt1(plan.cut.c)} kg`}));
    card.append(el('p',{textContent:`Pesaje: ${fmtWhen(wi)}${hours>0?` (faltan ${hours>48?`${Math.round(hours/24)} días`:`${hours} h`})`:''}${plan.cut.f?` · Combate: ${fmtWhen(new Date(plan.cut.f).getTime())}`:''}`}));
    const grid = el('div',{className:'cut-ref'});
    W.limits.forEach(l=>{ const at=wi-l.h*3600000; grid.append(el('div',{className:at<Date.now()?'past':''},[el('span',{textContent:`${l.h} h antes · ${new Date(at).toLocaleString('es-ES',{weekday:'short',hour:'2-digit',minute:'2-digit'})}`}), el('strong',{textContent:`≤ ${fmt1(plan.cut.c/(1-l.pct/100))} kg`})])); });
    card.append(el('p',{className:'fine',textContent:'Pesos de referencia: no estar por encima de estas cifras en cada momento. Pésate por la mañana y por la noche y apunta la hora, el color de la orina y cómo te encuentras.'}), grid);
    const alarm = el('div',{className:'alarm'},[el('strong',{textContent:'Si notas algo de esto, para y avisa a tu entrenador o busca atención médica:'})]);
    const ul = el('ul'); W.redFlags.forEach(x=>ul.append(el('li',{textContent:x}))); alarm.append(ul, el('p',{textContent:'Nunca tomes diuréticos ni laxantes. Haz la pérdida de agua solo con supervisión.'}));
    card.append(alarm);
  }
  function renderHistory(){
    const box = $('#history'); box.textContent='';
    if(!entries.length){ box.append(el('p',{className:'fine',textContent:'Todavía no has guardado ningún registro. Ve a «Medirme» para añadir el primero.'})); return; }
    const keys = Object.keys(MEASURES).filter(k=>entries.some(e=>e.m && typeof e.m[k]==='number'));
    const head = el('tr',{},[el('th',{textContent:'Fecha'}), el('th',{textContent:'Peso'}), ...keys.map(k=>el('th',{textContent:MEASURES[k]})), el('th',{textContent:''})]);
    const body = el('tbody');
    [...entries].sort((a,b)=>b.d.localeCompare(a.d)).forEach(e=>{
      const del = el('button',{type:'button',className:'del',textContent:'×',title:'Eliminar registro'}); del.setAttribute('aria-label',`Eliminar registro del ${dateES(e.d)}`);
      del.addEventListener('click',()=>{ if(!confirm('¿Eliminar este registro de tu móvil? Si ya lo enviaste, tu entrenador lo conservará.')) return; entries=entries.filter(x=>x.i!==e.i); save(); refreshLog(); });
      const dateCell = el('td',{},[dateES(e.d)]); if(e.sent) dateCell.append(' ', el('span',{className:'sent',textContent:'✓ enviado'}));
      body.append(el('tr',{},[dateCell, el('td',{textContent:typeof e.w==='number'?`${fmt1(e.w)} kg`:'—'}), ...keys.map(k=>el('td',{textContent:typeof e.m?.[k]==='number'?`${fmt1(e.m[k])} cm`:'—'})), el('td',{},[del])]));
    });
    box.append(el('div',{className:'table-wrap'},[el('table',{},[el('thead',{},[head]), body])]));
  }
  function refreshLog(){ renderWeek(); renderProgress(); renderHistory(); updateSend(); renderReview(); }
  function save(){ if(!store.set(logKey, entries)) toast('No se ha podido guardar en este navegador. Comprueba que no estás en modo privado.'); }

  async function buildMessage(){
    const payload = {v:1, t:'log', c:{id:plan.c.id, tok:plan.c.tok, n:plan.c.n}, e:entries.map(e=>({i:e.i, d:e.d, t:e.t||'', w:e.w, m:e.m, u:e.u??null, fe:e.fe??null, q:e.q||null, n:e.n})),
      x:offplan.map(x=>({i:x.i, d:x.d, m:x.m, f:x.f, k:x.k, e:x.e, a:x.a}))};
    if(likes.g.length) payload.g = likes.g;
    const ad = adherence(35); if(ad.length) payload.ad = ad;
    const rt = challengeLog(); if(rt.length) payload.rt = rt;
    if(swaps.length) payload.cs = swaps.slice(-40).map(x=>[x.d, x.from, x.fq, x.to.n, x.tq, x.to.u]);
    const code = JRCodec.LOG_PREFIX + await JRCodec.encode(payload);
    const head = `Registro de ${plan.c.n || 'tu cliente'} (${entries.length} medición/es${offplan.length?`, ${offplan.length} comida/s fuera del plan`:''}${likes.g.length?`, ${likes.g.length} alimento/s que no me gustan`:''}) para ${plan.coach.n}.`;
    // Con la dirección de la app del entrenador, el mensaje lleva un enlace que la abre con el registro listo para importar.
    return plan.cfg.au ? `${head}\n👉 Entrenador, toca para importarlo: ${plan.cfg.au}#${code}` : `${head} Pega este mensaje en «Importar registro»:\n${code}`;
  }
  const hasSomething = () => entries.length>0 || offplan.length>0 || likes.g.length>0 || adherence(35).length>0 || swaps.length>0 || challengeLog().length>0;
  async function updateSend(){
    const has = entries.length>0 || offplan.length>0 || likes.g.length>0 || adherence(35).length>0 || swaps.length>0 || challengeLog().length>0;
    ['#send-whatsapp','#send-share','#send-copy'].forEach(s=>{ $(s).classList.toggle('disabled-link',!has); $(s).setAttribute('aria-disabled',String(!has)); });
    const pending = entries.filter(e=>!e.sent).length + offplan.filter(x=>!x.sent).length + (likes.g.length && !likes.sent ? 1 : 0) + swaps.filter(x=>!x.sent).length + Object.values(done).filter(r=>!r.sent&&r.m.length).length;
    $('#send-status').textContent = !has ? 'Guarda al menos un registro para poder enviarlo.' : (pending ? `Tienes ${pending} registro(s) sin enviar. Se enviarán todos los guardados; tu entrenador no recibirá duplicados.` : 'Todos tus registros están enviados. Puedes reenviarlos si te lo pide tu entrenador.');
    if(!has){ $('#send-whatsapp').href='#'; return; }
    const msg = await buildMessage();
    $('#send-whatsapp').href = `https://wa.me/${plan.coach.ph}?text=${encodeURIComponent(msg)}`;
    $('#send-text').value = msg;
    $('#send-share').classList.toggle('hidden', typeof navigator.share!=='function');
  }
  function markSent(){ entries.forEach(e=>{ e.sent=true; }); offplan.forEach(x=>{ x.sent=true; }); likes.sent=true; swaps.forEach(x=>{ x.sent=true; }); Object.values(done).forEach(r=>{ r.sent=true; }); save(); store.set(offKey, offplan); store.set(likesKey, likes); store.set(swKey, swaps); store.set(doneKey, done); refreshLog(); }

  function bind(){
    document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{
      document.querySelectorAll('.tab').forEach(t=>{ const on=t===tab; t.classList.toggle('active',on); if(on) t.setAttribute('aria-current','page'); else t.removeAttribute('aria-current'); });
      ['plan','progress','log'].forEach(id=>$(`#tab-${id}`).classList.toggle('hidden', tab.dataset.tab!==id));
      if(tab.dataset.tab==='progress') renderProgress();
    }));
    $('#print-plan').addEventListener('click',()=>window.print());
    const form = $('#log-form'); form.date.value = todayISO(); form.date.max = todayISO(); if(plan.cut) form.time.value = new Date().toTimeString().slice(0,5);
    form.addEventListener('submit', ev=>{
      ev.preventDefault();
      const fd = new FormData(form); const date = String(fd.get('date')||'');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){ toast('Indica la fecha.'); return; }
      const wRaw = String(fd.get('weight')||'').replace(',','.').trim(); const w = wRaw==='' ? null : num(wRaw,30,350);
      if(wRaw!=='' && w===null){ toast('Revisa el peso: debe estar entre 30 y 350 kg.'); return; }
      const m = {};
      for(const k of plan.ms){ const raw=String(fd.get(`m_${k}`)||'').replace(',','.').trim(); if(raw==='') continue; const v=num(raw,20,250); if(v===null){ toast(`Revisa ${MEASURES[k].toLowerCase()}: entre 20 y 250 cm.`); return; } m[k]=v; }
      const q = {}; ['e','h','s','c'].forEach(k=>{ const v=Number(fd.get(`q_${k}`)); if(Number.isInteger(v)&&v>=1&&v<=5) q[k]=v; });
      if(w===null && !Object.keys(m).length && !Object.keys(q).length){ toast('Introduce al menos el peso, un perímetro o el check-in.'); return; }
      const rnd = new Uint8Array(6); crypto.getRandomValues(rnd);
      const t = /^\d{2}:\d{2}$/.test(String(fd.get('time')||'')) ? String(fd.get('time')) : '';
      const u = fd.get('urine') ? Number(fd.get('urine')) : null; const fe = fd.get('feel') ? Number(fd.get('feel')) : null;
      entries.push({i:`${Date.now().toString(36)}${[...rnd].map(b=>b.toString(36)).join('')}`.slice(0,24), d:date, t, w, m, u, fe, q:Object.keys(q).length?q:null, n:str(fd.get('note'),120).trim()});
      const alarm = (u>=7 || fe===1);
      save(); form.reset(); form.date.value=todayISO(); if(plan.cut) form.time.value = new Date().toTimeString().slice(0,5); refreshLog(); toast(alarm ? '⚠ Orina muy oscura o te encuentras muy mal: para el corte y avisa a tu entrenador.' : 'Registro guardado. Ahora pulsa «Enviar por WhatsApp» 👇');
      // Lleva directamente al botón de enviar, resaltado.
      const sc=$('#send-whatsapp').closest('.card'); if(sc){ sc.classList.add('send-highlight'); sc.scrollIntoView({behavior:'smooth',block:'center'}); setTimeout(()=>sc.classList.remove('send-highlight'),6000); }
    });
    $('#send-whatsapp').addEventListener('click', ev=>{ if(!hasSomething()){ ev.preventDefault(); return; } setTimeout(markSent, 300); });
    $('#send-share').addEventListener('click', async ()=>{ if(!hasSomething()) return; try { await navigator.share({text:await buildMessage()}); markSent(); } catch(e){ /* cancelado */ } });
    $('#send-copy').addEventListener('click', async ()=>{
      if(!hasSomething()) return; const text = await buildMessage(); const area=$('#send-text');
      try { await navigator.clipboard.writeText(text); toast('Mensaje copiado. Pégalo en el chat con tu entrenador.'); markSent(); }
      catch(e){ area.classList.remove('hidden'); area.focus(); area.select(); toast('Copia el texto seleccionado y envíaselo a tu entrenador.'); }
    });
  }

  /* ================= REVISIÓN SEMANAL ================= */
  function lastEntryDays(){
    const withData = entries.filter(e=>e.w!==null||Object.keys(e.m||{}).length);
    if(!withData.length) return null;
    const last = withData.map(e=>e.d).sort().at(-1);
    return Math.max(0, Math.round((Date.parse(`${todayISO()}T00:00:00Z`)-Date.parse(`${last}T00:00:00Z`))/86400000));
  }
  function reviewDue(){
    const days = lastEntryDays(); if(days===null) return true;
    const isDay = new Date().getDay()===DOW[plan.cfg.rd];
    return days>=7 || (isDay && days>0);
  }
  function renderReview(){
    const card=$('#review-card'); if(!card) return; card.textContent='';
    const due=reviewDue(); const days=lastEntryDays();
    card.classList.toggle('due',due);
    card.append(el('h2',{textContent:due?'⏰ Te toca tu revisión semanal':'📅 Revisión semanal'}),
      el('p',{textContent:`Tu entrenador te pide pesarte y medirte cada ${DAYS[plan.cfg.rd]} a las ${plan.cfg.rt}. ${days===null?'Aún no has hecho ninguna.':days===0?'Hoy ya has registrado.':`Tu último registro fue hace ${days} día${days===1?'':'s'}.`}`}));
    const btn=el('button',{type:'button',className:'btn',textContent:'📅 Añadir alarma semanal a mi calendario'}); btn.addEventListener('click',downloadReminder);
    card.append(el('div',{className:'actions'},[btn]), el('p',{className:'fine',textContent:'Se descarga un evento que se repite cada semana con aviso; ábrelo y pulsa «Añadir» en el calendario de tu móvil.'}));
    const banner=$('#review-banner'); banner.classList.toggle('hidden',!due); banner.textContent='';
    if(due){ const go=el('button',{type:'button',className:'btn btn-primary',textContent:'Ir a medirme'}); go.addEventListener('click',()=>document.querySelector('.tab[data-tab=log]').click());
      banner.append(el('span',{textContent:'⏰ Te toca tu revisión semanal: peso, medidas y cómo ha ido la semana.'}), go); }
  }
  function downloadReminder(){
    const p2=n=>String(n).padStart(2,'0'); const [hh,mm]=plan.cfg.rt.split(':').map(Number);
    const d=new Date(); d.setHours(hh,mm,0,0); let diff=(DOW[plan.cfg.rd]-d.getDay()+7)%7; if(diff===0&&d<new Date()) diff=7; d.setDate(d.getDate()+diff);
    const start=`${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}T${p2(hh)}${p2(mm)}00`;
    const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
    const esc=t=>String(t).replace(/\\/g,'\\\\').replace(/;/g,'\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
    const enc=new TextEncoder();
    const fold=line=>{ const out=[]; let cur=''; for(const ch of line){ if(enc.encode(cur+ch).length>73){ out.push(cur); cur=' '+ch; } else cur+=ch; } out.push(cur); return out.join('\r\n'); };
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JR Training Performance//Nutricion//ES','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
      `UID:jr-revision-${plan.c.id}@jr-training-performance`,`DTSTAMP:${stamp}`,`DTSTART:${start}`,'DURATION:PT15M',`RRULE:FREQ=WEEKLY;BYDAY=${plan.cfg.rd}`,
      `SUMMARY:${esc('Revisión semanal JR: peso y medidas')}`,
      `DESCRIPTION:${esc(`Pésate en ayunas, mide tus perímetros, responde el check-in y envía el registro a ${plan.coach.n} desde tu enlace:\n${location.href}`)}`,
      'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${esc('Revisión semanal JR')}`,'TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'];
    const blob=new Blob([lines.map(fold).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'});
    const a=el('a',{href:URL.createObjectURL(blob),download:'revision-semanal-jr.ics'}); document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    toast('Recordatorio descargado: ábrelo y añádelo a tu calendario.');
  }

  /* ================= BASE DE ALIMENTOS (para registrar lo comido) ================= */
  let foodIndex=null;
  function foods(){
    if(foodIndex) return foodIndex;
    foodIndex=new Map();
    const cc=c=>({protein:'p',carb:'c',fat:'f',fruitveg:'v'}[c]||'o');
    (window.JR_BASE_FOODS||[]).forEach(f=>foodIndex.set(f[0],{kcal:f[2],p:f[3],c:f[4],f:f[5],unit:f[6]==='ml'?'ml':'g',cat:cc(f[1])}));
    (window.BEDCA_FOODS||[]).forEach(f=>{ const label=foodIndex.has(f[1])?`${f[1]} · BEDCA`:f[1]; foodIndex.set(label,{kcal:f[3],p:f[4],c:f[5],f:f[6],unit:'g',cat:cc(f[2])}); });
    const dl=el('datalist',{id:'food-list'}); [...foodIndex.keys()].forEach(n=>dl.append(el('option',{value:n}))); document.body.append(dl);
    return foodIndex;
  }
  const planReady = () => plan.days.every(d=>d.m.every(m=>m.o.every(o=>o.i.every(x=>x[3]!==null&&x[4]!==null))));
  /* Enlaces de versiones anteriores (sin kcal ni tipo por alimento): se completan buscando el nombre en la base JR/BEDCA.
     Lo que no se encuentra (recetas propias, marcas) queda sin calcular y no se ajusta. */
  function enrichOldPlan(){
    if(planReady()) return; const F=foods();
    plan.days.forEach(d=>d.m.forEach(m=>m.o.forEach(o=>o.i.forEach(x=>{ const info=F.get(x[0]); if(!info) return;
      if(x[3]===null) x[3]=Math.round(info.kcal*x[1]/100); if(x[4]===null) x[4]=info.cat; }))));
  }
  const oldLinkNote = () => el('p',{className:'notes',textContent:'Tu enlace es de una versión anterior y algunos alimentos no se han podido calcular (no se ajustan). Para que todo funcione, pide a tu entrenador el enlace nuevo de tu plan.'});

  /* ================= ME HE SALIDO DEL PLAN ================= */
  const round5 = g => Math.max(0, Math.round(g/5)*5);
  function openOffplan(){
    const box=$('#offplan'); box.textContent=''; box.classList.remove('hidden'); $('#eatout')?.classList.add('hidden'); $('#shop').classList.add('hidden'); $('#likes').classList.add('hidden');
    box.append(el('h3',{textContent:'🍔 Me he salido del plan'}), el('p',{className:'fine',textContent:'Apunta lo que has comido y te propongo cómo seguir el resto del día. Un desliz no estropea tu progreso: cuenta lo que haces la mayoría de los días.'}));
    enrichOldPlan(); if(!planReady()) box.append(oldLinkNote());
    let di=activeDay; const daySel=el('select',{'aria-label':'Tipo de día'}); plan.days.forEach((d,i)=>daySel.append(el('option',{value:String(i),textContent:d.l||'Hoy',selected:i===di})));
    const mealSel=el('select',{'aria-label':'Comida que has cambiado'}); const doneBox=el('div',{className:'done-list'});
    const fillMeals=()=>{ mealSel.textContent=''; plan.days[di].m.forEach((m,i)=>mealSel.append(el('option',{value:String(i),textContent:`${m.n}${m.h?` (${m.h})`:''}`}))); mealSel.append(el('option',{value:'extra',textContent:'Algo extra (además del plan)'})); fillDone(); };
    const fillDone=()=>{ doneBox.textContent=''; const rep=mealSel.value; plan.days[di].m.forEach((m,i)=>{ if(String(i)===rep) return; const cb=el('input',{type:'checkbox',value:String(i),checked:rep!=='extra'&&i<Number(rep)}); doneBox.append(el('label',{className:'check'},[cb,` ${m.n}`])); }); };
    daySel.addEventListener('change',()=>{ di=Number(daySel.value); fillMeals(); }); mealSel.addEventListener('change',fillDone);
    const rows=el('div',{className:'eat-rows'});
    const addRow=()=>{ const name=el('input',{type:'text',placeholder:'Escribe y elige el alimento…',autocomplete:'off'}); name.setAttribute('list','food-list'); name.setAttribute('aria-label','Alimento');
      const g=el('input',{type:'text',placeholder:'g',autocomplete:'off'}); g.inputMode='decimal'; g.setAttribute('aria-label','Cantidad en gramos o ml');
      const x=el('button',{type:'button',className:'del',textContent:'×'}); x.setAttribute('aria-label','Quitar'); x.addEventListener('click',()=>{ row.remove(); if(!rows.children.length) addRow(); });
      const row=el('div',{className:'eat-row'},[name,g,x]); rows.append(row); };
    addRow();
    const add=el('button',{type:'button',className:'btn',textContent:'＋ Otro alimento'}); add.addEventListener('click',addRow);
    const calc=el('button',{type:'button',className:'btn btn-primary',textContent:'Calcular ajuste'}); const result=el('div',{className:'offplan-result'});
    calc.addEventListener('click',()=>compute(di,mealSel.value,[...doneBox.querySelectorAll('input:checked')].map(c=>Number(c.value)),rows,result));
    if(plan.days.length>1) box.append(el('label',{className:'field'},[el('span',{textContent:'¿Qué tipo de día es hoy?'}),daySel]));
    box.append(el('label',{className:'field'},[el('span',{textContent:'¿Qué comida has cambiado?'}),mealSel]),
      el('div',{className:'field'},[el('span',{textContent:'Comidas que ya has hecho hoy según el plan'}),doneBox]),
      el('div',{className:'field'},[el('span',{textContent:'¿Qué has comido? (aprox. en gramos; si no lo sabes, estima)'}),rows]),
      el('div',{className:'actions'},[add,calc]), result);
    fillMeals();
  }
  function compute(di,rep,done,rows,result){
    const F=foods(); const eaten={kcal:0,p:0,c:0,f:0}; const list=[]; let bad=false;
    rows.querySelectorAll('.eat-row').forEach(r=>{ const [n,g]=r.querySelectorAll('input'); const name=n.value.trim(); if(!name) return; const info=F.get(name); const grams=num(String(g.value).replace(',','.'),1,5000);
      if(!info||grams===null){ bad=true; return; } const k=grams/100; eaten.kcal+=info.kcal*k; eaten.p+=info.p*k; eaten.c+=info.c*k; eaten.f+=info.f*k; list.push(`${name} ${fmt1(grams)} ${info.unit}`); });
    result.textContent='';
    if(bad){ result.append(el('p',{className:'notes',textContent:'Revisa los alimentos: elígelos de la lista que aparece al escribir y pon la cantidad en gramos.'})); return; }
    if(!list.length){ result.append(el('p',{className:'notes',textContent:'Añade al menos un alimento.'})); return; }
    const day=plan.days[di]; const rec=m=>m.o[Math.min(Math.max(m.s,0),m.o.length-1)];
    const kcalOf=o=>o.t&&o.t[0]!=null?o.t[0]:o.i.reduce((a,x)=>a+(x[3]||0),0);
    const planned = rep==='extra'?0:kcalOf(rec(day.m[Number(rep)]));
    const excess = Math.round(eaten.kcal-planned);
    const remaining = day.m.map((m,i)=>({m,i})).filter(({i})=>String(i)!==rep && !done.includes(i));
    let cut=0; const lines=[];
    result.append(el('p',{className:'offplan-sum',textContent:`Has comido ≈ ${Math.round(eaten.kcal)} kcal${rep==='extra'?' extra':` en lugar de ≈ ${Math.round(planned)} kcal previstas`}: ${excess>0?'+':''}${excess} kcal.`}));
    if(excess<=50){ result.append(el('p',{textContent:excess<0?'Has comido menos de lo previsto: sigue el plan con normalidad, no hace falta añadir nada.':'La diferencia es pequeña: sigue el plan con normalidad.'})); }
    else if(plan.cfg.cp===0){ result.append(el('p',{textContent:'Tu entrenador prefiere que no compenses: sigue el plan con normalidad. Guárdalo para que lo sepa.'})); }
    else if(!remaining.length){ result.append(el('p',{textContent:'Ya no te quedan comidas hoy: mañana sigue el plan con normalidad. No hace falta compensar.'})); }
    else {
      const wanted=excess*plan.cfg.cp/100;
      const red=remaining.map(({m})=>rec(m).i.filter(x=>['c','f','o','r'].includes(x[4])).reduce((a,x)=>a+(x[3]||0),0));
      const total=red.reduce((a,b)=>a+b,0); cut=Math.min(wanted,0.4*total);
      if(total<=0){ result.append(el('p',{textContent:'Las comidas que te quedan ya son ligeras: sigue el plan con normalidad.'})); cut=0; }
      else {
        result.append(el('p',{textContent:`Ajuste propuesto: −${Math.round(cut)} kcal repartidas en las comidas que te quedan, reduciendo hidratos y grasas. La proteína y la verdura no se tocan.${cut<wanted-1?' No se compensa más para que no pases hambre: el resto, sin preocuparte.':''}`}));
        remaining.forEach(({m},k)=>{ if(!red[k]) return; const f=1-(cut*red[k]/total)/red[k]; const o=rec(m);
          const ul=el('ul',{className:'adj-list'}); o.i.forEach(x=>{ const change=['c','f','o','r'].includes(x[4]); const ng=change?round5(x[1]*f):x[1];
            ul.append(el('li',{},[el('span',{textContent:x[0]}),el('span',{className:'qty',textContent:change&&ng!==x[1]?`${fmt1(x[1])} → ${qtyTxt(ng, x[2], x[6])}`:qtyTxt(x[1], x[2], x[6])})])); });
          result.append(el('div',{className:'adj-meal'},[el('strong',{textContent:`${m.n}${m.h?` · ${m.h}`:''} (opción recomendada)`}),ul])); });
      }
    }
    result.append(el('p',{className:'fine',textContent:'Son estimaciones. Si te pasa a menudo, coméntalo con tu entrenador: quizá conviene ajustar el plan o pautar comidas libres.'}));
    const saveBtn=el('button',{type:'button',className:'btn btn-primary',textContent:'Guardar (se enviará a tu entrenador con tu próximo registro)'});
    saveBtn.addEventListener('click',()=>{ const rnd=new Uint8Array(5); crypto.getRandomValues(rnd);
      offplan.push({i:`${Date.now().toString(36)}${[...rnd].map(b=>b.toString(36)).join('')}`.slice(0,24), d:todayISO(), m:rep==='extra'?'Extra':day.m[Number(rep)].n, f:list.join(', ').slice(0,300), k:Math.round(eaten.kcal), e:excess, a:Math.round(cut), sent:false});
      if(!store.set(offKey,offplan)) toast('No se ha podido guardar en este navegador.'); else toast('Guardado. Envíaselo a tu entrenador desde «Medirme».');
      saveBtn.disabled=true; updateSend(); });
    result.append(el('div',{className:'actions'},[saveBtn]));
  }

  /* ================= LISTA DE LA COMPRA ================= */
  // Igual que shopFreeSkips en app.js: x comidas libres por cada 7 días de lista, empezando por los últimos días.
  function freeSkips(days,free){
    const total=days.reduce((a,d)=>a+d.times,0); const skip=days.map(()=>({}));
    free.forEach(fm=>{ let left=Math.round(fm.x*total/7);
      for(let i=days.length-1;i>=0&&left>0;i--){ if(!days[i].meals.includes(fm.r)) continue; const cur=skip[i][fm.r]||0; const take=Math.min(left,days[i].times-cur); if(take>0){ skip[i][fm.r]=cur+take; left-=take; } } });
    return skip;
  }
  function openShop(){
    const box=$('#shop'); box.textContent=''; box.classList.remove('hidden'); $('#eatout')?.classList.add('hidden'); $('#offplan').classList.add('hidden'); $('#likes').classList.add('hidden');
    box.append(el('h3',{textContent:'🛒 Lista de la compra'}));
    enrichOldPlan(); if(!planReady()) box.append(oldLinkNote());
    const wk=plan.days.length>=7; const two=plan.days.length>1&&!wk; const COOKED=/cocinad|cocid|asad|hervid|a la plancha|al horno|escurrid/i;
    const num=(v)=>{ const i=el('input',{type:'number',min:'0',max:'14',value:String(v)}); i.inputMode='numeric'; return i; };
    const dIn=two?[num(4),num(3)]:wk?[num(1)]:[num(7)];
    const mode=el('select',{},[el('option',{value:'chosen',textContent:'Las opciones que he elegido en mi plan'}),el('option',{value:'rotate',textContent:'Ir rotando todas las opciones'}),el('option',{value:'sel',textContent:'Solo la opción recomendada'})]);
    mode.value='chosen';
    // 1.30.0: ordenar por pasillo del súper (por defecto) o por tipo de alimento; se recuerda en este móvil.
    const order=el('select',{},[el('option',{value:'aisle',textContent:'Pasillo del súper'}),el('option',{value:'type',textContent:'Tipo de alimento'})]); order.value=store.get('jr-cliente-orden-compra','aisle')==='type'?'type':'aisle';
    const free=(plan.fm||[]).filter(f=>f.r&&plan.days.some(d=>d.m.some(m=>m.n===f.r)));
    const freeCb=el('input',{type:'checkbox',checked:true});
    const out=el('div',{className:'shop-out'}); let text='';
    const copy=el('button',{type:'button',className:'btn',textContent:'Copiar lista'});
    copy.addEventListener('click',async()=>{ try{ await navigator.clipboard.writeText(text); toast('Lista copiada.'); }catch(e){ toast('No se pudo copiar automáticamente.'); } });
    // 1.29.0: lo tachado se guarda en este móvil (por plan) y sigue tachado al volver a abrir la lista.
    const tickKey=`jr-cliente-compra-${plan.c.id}`; const tk=store.get(tickKey,null); const ticks=new Set(tk&&tk.p===plan.p.d+plan.p.n&&Array.isArray(tk.k)?tk.k:[]);
    const saveTicks=()=>store.set(tickKey,{p:plan.p.d+plan.p.n,k:[...ticks]});
    out.addEventListener('click',e=>{ const li=e.target.closest('li[data-k]'); if(!li) return; const on=li.classList.toggle('done'); if(on) ticks.add(li.dataset.k); else ticks.delete(li.dataset.k); saveTicks(); });
    // 1.30.0: compartir la lista (sin lo ya tachado) por WhatsApp u otra app, por si compra otra persona de casa.
    const share=el('button',{type:'button',className:'btn btn-primary',textContent:'📤 Compartir lista'});
    share.addEventListener('click',async()=>{ const pend=text.split('\n').filter(l=>{ const m=/^- (.+?):/.exec(l); if(!m) return true; return ![...ticks].some(k=>k.split('|')[0]===m[1]); }).join('\n').replace(/\n{3,}/g,'\n\n');
      if(navigator.share){ try{ await navigator.share({title:'Lista de la compra',text:pend}); return; }catch(e){ if(e&&e.name==='AbortError') return; } }
      window.open(`https://wa.me/?text=${encodeURIComponent(pend)}`,'_blank','noopener'); });
    const clear=el('button',{type:'button',className:'btn',textContent:'Desmarcar todo'}); clear.addEventListener('click',()=>{ ticks.clear(); saveTicks(); draw(); });
    const draw=()=>{
      let counts=dIn.map(i=>Math.min(14,Math.max(0,Math.round(Number(i.value)||0)))); if(wk) counts=plan.days.map(()=>Math.min(4,counts[0])); const total=counts.reduce((a,b)=>a+b,0); const rotate=mode.value==='rotate'; const useChosen=mode.value==='chosen'; const acc=new Map();
      // 1.28.0: comidas libres descontadas (misma regla que la app del entrenador: x por cada 7 días, desde los últimos días).
      const useFree=free.length>0&&freeCb.checked; const tdays=plan.days.map((d,i)=>({times:i<counts.length?(counts[i]||0):0, meals:d.m.map(m=>m.n)}));
      const skips=useFree?freeSkips(tdays,free):[];
      plan.days.forEach((d,i)=>{ const times=counts[Math.min(i,counts.length-1)]||0; if(i>=counts.length||times<=0) return;
        d.m.forEach((m,mi)=>{ const opts=m.o.filter(o=>o&&o.i&&o.i.length); if(!opts.length) return; const ch=choices[`${i}|${mi}`]; const pickIdx=useChosen&&Number.isInteger(ch)&&ch<m.o.length?ch:Math.min(Math.max(m.s||0,0),m.o.length-1); const start=Math.max(0,opts.indexOf(m.o[pickIdx]));
          const n=Math.max(0,times-((skips[i]||{})[m.n]||0));
          for(let k=0;k<n;k++){ const o=opts[rotate?(start+k)%opts.length:start];
            o.i.forEach(x=>{ const parts=x[5]&&x[5].length?x[5]:[[x[0],x[1],x[2],x[4]||'o',x[6]]];
              parts.forEach(([n,q,u,c,ps])=>{ const key=`${n}|${u}`; const cur=acc.get(key)||{n,u,c:c||'o',q:0,ps}; cur.q+=q; acc.set(key,cur); }); }); } }); });
      out.textContent=''; text=`Lista de la compra · ${plan.p.n} · ${total} ${total===1?'día':'días'}\n`;
      const aisle=order.value==='aisle'&&typeof window.JR_SHOP_SECTION==='function'; store.set('jr-cliente-orden-compra',order.value);
      const groups=aisle?window.JR_SHOP_SECTIONS.map((_,i)=>i):['p','c','f','v','o']; const gOf=x=>aisle?window.JR_SHOP_SECTION(x.n,x.c):x.c; const gName=g=>aisle?window.JR_SHOP_SECTIONS[g]:CAT_NAMES[g];
      groups.forEach(c=>{ const list=[...acc.values()].filter(x=>gOf(x)===c).sort((a,b)=>a.n.localeCompare(b.n,'es')); if(!list.length) return;
        const ul=el('ul'); text+=`\n${gName(c)}\n`;
        list.forEach(x=>{ const pt=x.ps&&(Number(x.ps[3])||x.ps[2]>=50)?ptext(x.ps, x.q):''; const amount=(x.q>=1000?`${fmt1(x.q/1000)} ${x.u==='ml'?'L':'kg'}`:`${Math.round(x.q)} ${x.u}`)+(pt?` (${pt})`:''); const ck=COOKED.test(x.n);
          const yl=plan.yl[x.n]; const raw=yl?Math.round(x.q/yl/5)*5:0; const rawTxt=yl&&raw>0?`≈ ${raw>=1000?`${fmt1(raw/1000)} kg`:`${raw} g`} en crudo`:'';
          const li=el('li',{className:ticks.has(`${x.n}|${x.u}`)?'done':''},[el('span',{},[document.createTextNode(x.n)].concat(ck?[el('span',{className:'shop-tag',textContent:/escurrid/i.test(x.n)?'escurrido':'cocinado'})]:[]).concat(rawTxt?[el('small',{className:'raw-txt',textContent:` ${rawTxt}`})]:[])),el('span',{className:'qty',textContent:amount})]); li.dataset.k=`${x.n}|${x.u}`; ul.append(li); text+=`- ${x.n}: ${amount}${ck?(/escurrid/i.test(x.n)?' [peso escurrido]':' [peso cocinado]'):''}${rawTxt?` (${rawTxt})`:''}\n`; });
        out.append(el('div',{className:'shop-group'},[el('h4',{textContent:gName(c)}),ul])); });
      if(!acc.size) out.append(el('p',{className:'fine',textContent:'No hay nada que comprar con esos días.'}));
      // 1.28.0: suplementos del plan (dosis por toma).
      if(plan.sp&&plan.sp.length){ const ul=el('ul'); text+='\nSuplementos (comprueba lo que te queda)\n';
        plan.sp.forEach(x=>{ const line=`${x.a!==null?`${fmt1(x.a)} ${x.u} por toma`:'según pauta'}${x.d?` · ${x.d}`:''}`; ul.append(el('li',{},[el('span',{textContent:x.n}),el('span',{className:'qty',textContent:line})])); text+=`- ${x.n}: ${line}\n`; });
        out.append(el('div',{className:'shop-group'},[el('h4',{textContent:'Suplementos (comprueba lo que te queda)'}),ul])); }
      if(useFree) text+=`\n(Descontadas las comidas libres: ${free.map(f=>`${f.n} ${f.x}/semana`).join(', ')})\n`;
    };
    dIn.forEach(i=>i.addEventListener('input',draw)); mode.addEventListener('change',draw); order.addEventListener('change',draw); freeCb.addEventListener('change',draw);
    const fields=[el('label',{className:'field'},[el('span',{textContent:two?'Días de entreno':wk?'¿Cuántas semanas? (máx. 4)':'¿Para cuántos días?'}),dIn[0]])];
    if(two) fields.push(el('label',{className:'field'},[el('span',{textContent:'Días de descanso'}),dIn[1]]));
    fields.push(el('label',{className:'field'},[el('span',{textContent:'Opciones'}),mode]));
    fields.push(el('label',{className:'field'},[el('span',{textContent:'Ordenar por'}),order]));
    if(free.length) fields.push(el('label',{className:'check'},[freeCb,` Descontar mis comidas libres (${free.map(f=>`${f.n}: ${f.x}/semana en lugar de «${f.r}»`).join(' · ')})`]));
    const nChosen=Object.keys(choices).length;
    box.append(el('p',{className:'notes',textContent: nChosen?`✅ Usando las opciones que has elegido en tu plan (${nChosen} cambiada${nChosen===1?'':'s'}; en el resto, la recomendada ★). Para cambiar algo, toca otra opción en la comida y vuelve a abrir la lista.`:'Elige en cada comida de cada día la opción que vas a hacer (toca «Opción 2», «Opción 3»…) y la lista se hará con esas. Si no eliges nada, usa la recomendada ★.'}));
    box.append(el('div',{className:'shop-days'},fields), out, el('p',{className:'fine',textContent:'Toca un producto para tacharlo. «Ir rotando» cuenta un día de cada opción por turnos, empezando por la recomendada. Las recetas van desglosadas. Lo marcado como «cocinado» pesa distinto en crudo: compra según el producto. Redondea a envases.'}), el('div',{className:'actions'},[share, copy, clear]));
    draw();
  }

  /* ================= LO QUE NO ME GUSTA ================= */
  const LIKE_GROUPS = {'@pescado':'Pescado','@marisco':'Marisco','@huevo':'Huevo','@lacteos':'Lácteos','@frutossecos':'Frutos secos','@legumbres':'Legumbres','@carneroja':'Carne roja','@cerdo':'Cerdo','@setas':'Setas','@picante':'Picante'};
  const normLike = t => String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9ñ ]+/g,' ').replace(/\s+/g,' ').trim();
  const sameLike = (a,b) => { const x=normLike(a).split(' '), y=normLike(b).split(' '); return x.length===y.length && x.every((w,i)=>w===y[i]||w+'s'===y[i]||w+'es'===y[i]||y[i]+'s'===w||y[i]+'es'===w); };
  // 1.33.0: guía para comer fuera (contenido en guias.js). Solo consejos; no cambia el plan.
  function openEatOut(){
    const box=$('#eatout'); box.textContent=''; box.classList.remove('hidden'); ['offplan','shop','likes'].forEach(id=>$('#'+id).classList.add('hidden'));
    const G=window.JR_EATING_OUT; if(!G){ box.append(el('p',{className:'fine',textContent:'Guía no disponible.'})); return; }
    box.append(el('h3',{textContent:'🍽 Comer fuera sin salirte del plan'}));
    box.append(el('p',{className:'fine',textContent:'Elige dónde vas a comer y te digo qué pedir. Si puedes, intenta que se parezca a la comida de tu plan que toca a esa hora.'}));
    const chips=el('div',{className:'eo-chips'}); const out=el('div',{className:'eo-out'});
    const show=(id)=>{ out.textContent=''; chips.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.id===id));
      if(id==='general'){ out.append(el('ul',{className:'eo-list'},G.general.map(t=>el('li',{textContent:t}))));
        out.append(el('h4',{textContent:'Raciones con la mano (orientativo)'}), el('ul',{className:'eo-list'},G.hand.map(([a,b])=>el('li',{},[el('strong',{textContent:a+': '}),document.createTextNode(b)]))));
        return; }
      const p=G.places.find(x=>x.id===id); if(!p) return;
      out.append(el('h4',{className:'eo-ok',textContent:'✅ Mejor elige'}), el('ul',{className:'eo-list'},p.best.map(t=>el('li',{textContent:t}))));
      out.append(el('h4',{className:'eo-no',textContent:'⚠️ Con moderación'}), el('ul',{className:'eo-list'},p.limit.map(t=>el('li',{textContent:t}))));
      out.append(el('p',{className:'eo-tip',textContent:'💡 '+p.tip}));
    };
    [['general','📋 Consejos generales'],...G.places.map(p=>[p.id,`${p.icon} ${p.name}`])].forEach(([id,label])=>{ const b=el('button',{type:'button',className:'eo-chip',textContent:label}); b.dataset.id=id; b.addEventListener('click',()=>show(id)); chips.append(b); });
    box.append(chips,out); show('general');
  }
  function openLikes(){
    const box=$('#likes'); box.textContent=''; box.classList.remove('hidden'); $('#eatout')?.classList.add('hidden'); $('#offplan').classList.add('hidden'); $('#shop').classList.add('hidden');
    box.append(el('h3',{textContent:'🙅 Lo que no me gusta'}));
    box.append(el('p',{className:'fine',textContent:'Marca lo que no quieres comer. Se lo enviarás a tu entrenador junto con tu registro (desde «Medirme») y él preparará tu próximo plan sin esos alimentos. El plan que ves ahora no cambia solo.'}));
    const persist=()=>{ likes.sent=false; if(!store.set(likesKey, likes)) toast('No se ha podido guardar en este navegador.'); updateSend(); };
    const chips=el('div',{className:'like-groups'}); const list=el('div',{className:'like-list'});
    const drawList=()=>{ list.textContent=''; likes.g.filter(t=>t[0]!=='@').forEach(t=>{ const x=el('button',{type:'button',className:'like-x',textContent:'×'}); x.setAttribute('aria-label',`Quitar ${t}`);
        x.addEventListener('click',()=>{ likes.g=likes.g.filter(u=>u!==t); persist(); drawList(); }); list.append(el('span',{className:'like-term'},[document.createTextNode(t+' '),x])); }); };
    Object.entries(LIKE_GROUPS).forEach(([k,l])=>{ const b=el('button',{type:'button',className:'like-chip'+(likes.g.includes(k)?' on':''),textContent:l}); b.setAttribute('aria-pressed',String(likes.g.includes(k)));
      b.addEventListener('click',()=>{ likes.g = likes.g.includes(k) ? likes.g.filter(u=>u!==k) : [...likes.g,k]; b.classList.toggle('on',likes.g.includes(k)); b.setAttribute('aria-pressed',String(likes.g.includes(k))); persist(); }); chips.append(b); });
    const inp=el('input',{type:'text',maxLength:40,placeholder:'Otro alimento: brócoli, atún, champiñón…'}); inp.setAttribute('aria-label','Otro alimento que no me gusta'); inp.autocomplete='off';
    const add=()=>{ const t=inp.value.trim().replace(/\s+/g,' ').slice(0,40); if(!t) return; if(t.length<2){ toast('Escribe al menos 2 letras.'); return; } if(!/^[\p{L}\p{N} '’\-]+$/u.test(t)){ toast('Escribe solo letras y números.'); return; }
      if(likes.g.some(u=>u[0]!=='@'&&sameLike(u,t))){ inp.value=''; toast('Ya lo tienes en la lista.'); return; } if(likes.g.length>=40){ toast('Ya tienes muchos: coméntaselo a tu entrenador.'); return; }
      likes.g=[...likes.g,t]; inp.value=''; persist(); drawList(); inp.focus(); };
    const addBtn=el('button',{type:'button',className:'btn',textContent:'Añadir'}); addBtn.addEventListener('click',add); inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); add(); } });
    box.append(chips, el('div',{className:'like-add'},[inp,addBtn]), list, el('p',{className:'fine',textContent:'Si quitas algo de la lista, díselo a tu entrenador: solo le llegan los alimentos que añades.'}));
    drawList();
  }

  function bindExtras(){
    $('#likes-btn').addEventListener('click',openLikes);
    $('#eatout-btn')?.addEventListener('click',openEatOut);
    $('#offplan-btn').addEventListener('click',openOffplan);
    $('#shop-btn').addEventListener('click',openShop);
  }

  // 1.35.1: versión visible y aviso de novedades (una vez por versión) para que el cliente vea lo nuevo.
  const APP_V='1.36.0';
  const NEWS=[['✅','La opción que elijas en cada comida se queda guardada y la lista de la compra usa esas','meals'],['📖','Las recetas se ven dentro de cada comida: «Ver ingredientes»','meals'],['🎯','Reto de la semana','challenge'],['📅','Tu semana','my-week'],['⏰','Ahora toca: la comida que te toca según la hora','now-next'],['🍽','Comer fuera: qué pedir en cada sitio','eatout-btn'],['🛒','Lista de la compra por pasillos del súper','shop-btn']];
  function renderWhatsNew(){
    const box=$('#whatsnew'); if(!box) return; const key='jr-cliente-novedades'; if(store.get(key,'')==='1.36'){ box.classList.add('hidden'); return; }
    box.textContent=''; box.append(el('strong',{textContent:'✨ Novedades en tu plan'}));
    const ul=el('ul'); NEWS.forEach(([i,t,id])=>{ const target=document.getElementById(id); if(!target||target.classList.contains('hidden')) return;
      const b=el('button',{type:'button',className:'wn-link',textContent:`${i} ${t}`}); b.addEventListener('click',()=>{ const n=document.getElementById(id); if(n&&!n.classList.contains('hidden')){ n.scrollIntoView({behavior:'smooth',block:'center'}); if(id.endsWith('-btn')) n.classList.add('flash-btn'),setTimeout(()=>n.classList.remove('flash-btn'),1500);} });
      ul.append(el('li',{},[b])); });
    const close=el('button',{type:'button',className:'btn',textContent:'Entendido'}); close.addEventListener('click',()=>{ store.set(key,'1.36'); box.classList.add('hidden'); });
    box.append(ul, close); box.classList.remove('hidden');
  }
  (async function init(){
    if(window.JR_LOGO_SVG) document.querySelectorAll('[data-logo]').forEach(n=>{ n.innerHTML = window.JR_LOGO_SVG; });
    if(!(await loadPlan())){ document.querySelectorAll('.tab-panel,.tabs').forEach(n=>n.classList.add('hidden')); return; }
    renderHeader(); renderMeals(); renderExtras(); renderMeasureFields(); renderCut(); bind(); bindExtras(); refreshLog();
    renderWhatsNew(); { const v=$('#app-version'); if(v) v.textContent=`· versión ${APP_V}`; }
    if(window.JRPhotos) JRPhotos.mount($('#photos'),{owner:`me:${plan.c.id}`, toast, shareTitle:`Mi progreso · ${plan.c.n||''}`, note:'Tus fotos se guardan solo en este móvil: nadie las ve salvo que tú las compartas. Con «Compartir» puedes enviárselas a tu entrenador por WhatsApp.'});
  })();
})();
