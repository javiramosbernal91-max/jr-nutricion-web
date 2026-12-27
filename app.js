'use strict';

/* JR Training Performance · Nutrición
   Aplicación local sin servidor. Los datos se guardan en localStorage del navegador.
   Los valores de alimentos son orientativos: validar con etiquetas/bases de datos fiables.
*/

const STORAGE_KEY = 'jr-performance-nutrition-v1';
/* Si algo falla al abrir, en vez de una pantalla en blanco se muestra el error y un botón para forzar la
   actualización (borra solo la caché del modo sin conexión; los clientes y planes siguen en el navegador). */
function showFatal(msg){
  try{
    if(document.getElementById('fatal-box'))return;
    const box=document.createElement('div');box.id='fatal-box';
    box.setAttribute('style','position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#1d0f2e;color:#fff;border:2px solid #ff2fd1;border-radius:12px;padding:14px;font:14px system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6)');
    const t=document.createElement('p');t.style.margin='0 0 8px';t.textContent='⚠ La app ha tenido un problema al abrirse. Pulsa «Forzar actualización». Si sigue igual, haz una captura de este aviso y envíasela a quien te mantiene la app.';
    const d=document.createElement('p');d.setAttribute('style','margin:0 0 10px;font:12px monospace;color:#ffb3ec;word-break:break-word');d.textContent=String(msg||'Error desconocido').slice(0,300);
    const b=document.createElement('button');b.type='button';b.textContent='🔄 Forzar actualización';b.setAttribute('style','padding:10px 14px;border:0;border-radius:9px;background:#ff2fd1;color:#fff;font-weight:800;font-size:15px');
    b.addEventListener('click',async()=>{try{if(navigator.serviceWorker){const regs=await navigator.serviceWorker.getRegistrations();await Promise.all(regs.map(r=>r.unregister()));}if(window.caches){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)));}}catch(e){}location.replace(location.pathname+'?v='+Date.now());});
    box.append(t,d,b);(document.body||document.documentElement).append(box);
  }catch(e){}
}
window.addEventListener('error',e=>showFatal(`${e.message||e.error||'Error'}${e.lineno?` (línea ${e.lineno})`:''}`));
window.addEventListener('unhandledrejection',e=>showFatal(e.reason&&e.reason.message||String(e.reason)));
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const round = (n, d = 0) => Number(Number(n || 0).toFixed(d));
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const fmt = n => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(Number(n || 0));
const fmt1 = n => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(Number(n || 0));

const DEFAULT_FOODS = (Array.isArray(window.JR_BASE_FOODS) ? window.JR_BASE_FOODS : []).map((f, i) => ({id:`f-${i+1}`, name:f[0], category:f[1], kcal:f[2], p:f[3], c:f[4], f:f[5], unit:f[6], tags:f[7]}));

const GOALS = {
  loss: {label:'Pérdida de grasa', adjustment:-15},
  gain: {label:'Ganancia muscular', adjustment:8},
  recomp: {label:'Recomposición corporal', adjustment:-5},
  maintenance: {label:'Mantenimiento', adjustment:0},
  performance: {label:'Rendimiento deportivo', adjustment:0}
};
const ACTIVITY = [
  {value:1.2,label:'Sedentaria · 1,20'},
  {value:1.375,label:'Ligera · 1,375'},
  {value:1.55,label:'Moderada · 1,55'},
  {value:1.725,label:'Alta · 1,725'},
  {value:1.9,label:'Muy alta · 1,90'}
];
const MEALS = [
  {id:'breakfast',name:'Desayuno',share:.20,protein:['Proteína de suero en polvo','Skyr natural','Claras de huevo','Queso fresco batido 0%'],carb:['Avena','Pan integral','Tortitas de arroz'],fat:['Crema de cacahuete 100%','Almendras','Nueces'],fixed:['Plátano','Frutos rojos','Manzana'],fixedGrams:80},
  {id:'snack1',name:'Media mañana',share:.10,protein:['Skyr natural','Queso fresco batido 0%','Fiambre de pavo alto en carne','Atún al natural escurrido'],carb:['Pan integral','Plátano','Tortitas de arroz','Avena'],fat:['Almendras','Crema de cacahuete 100%','Nueces'],fixed:['Manzana','Frutos rojos','Plátano'],fixedGrams:70},
  {id:'lunch',name:'Comida',share:.30,protein:['Pechuga de pollo cocinada','Pechuga de pavo cocinada','Ternera magra cocinada','Merluza','Tofu firme'],carb:['Arroz blanco seco','Pasta seca','Patata cocida','Boniato asado','Quinoa seca'],fat:['Aceite de oliva virgen extra','Aguacate'],fixed:['Brócoli','Calabacín','Zanahoria','Tomate','Espinacas'],fixedGrams:150},
  {id:'snack2',name:'Merienda',share:.10,protein:['Proteína de suero en polvo','Skyr natural','Queso fresco batido 0%','Requesón / cottage bajo en grasa'],carb:['Pan integral','Avena','Tortitas de arroz','Plátano'],fat:['Almendras','Crema de cacahuete 100%','Nueces'],fixed:['Plátano','Manzana','Frutos rojos'],fixedGrams:70},
  {id:'dinner',name:'Cena',share:.30,protein:['Merluza','Bacalao','Pechuga de pavo cocinada','Pechuga de pollo cocinada','Huevo entero'],carb:['Patata cocida','Boniato asado','Arroz blanco seco','Pan integral'],fat:['Aceite de oliva virgen extra','Aguacate'],fixed:['Calabacín','Espinacas','Tomate','Brócoli','Zanahoria'],fixedGrams:150}
];

/* Base BEDCA (foods-bedca.js). Se añade a la base local sin sustituir la base orientativa JR ni los alimentos propios. */
const BEDCA_FOODS = (Array.isArray(window.BEDCA_FOODS) ? window.BEDCA_FOODS : []).map(r => ({
  id:`bedca-${r[0]}`, name:r[1], category:r[2], kcal:r[3], p:r[4], c:r[5], f:r[6], unit:'g', tags:[],
  source:'BEDCA', sourceId:String(r[0]), edible:r[7], group:r[8], review:r[9]||''
}));
/* 1.29.1 · Rendimiento (g cocinados por 100 g en crudo) estimado con pares crudo/cocinado de CIQUAL 2020 (ANSES):
   carnes = proteína en crudo ÷ proteína cocinada; pasta = materia seca en crudo ÷ materia seca cocinada. Solo donde la
   fuente describe la misma pieza y la misma cocción; el resto lo pone el profesional. */
const CIQUAL_YIELDS = {
  'f-1':[78,'CIQUAL 2020: pollo, filete sin piel crudo (36017) → a la plancha (36018)'],
  'f-2':[83,'CIQUAL 2020: pavo, escalope crudo (36304) → a la plancha (36306)'],
  'f-3':[81,'CIQUAL 2020: ternera, cadera cruda (6206) → a la plancha (6207)'],
  'f-22':[102,'CIQUAL 2020: patata pelada cruda (4008) → hervida (4028)'],
  'bedca-1072':[285,'CIQUAL 2020: pasta seca al huevo cruda (9821) → hervida (9822)']
};
/* 1.29.2 · Aproximados donde las fuentes oficiales no dan el par exacto o no coinciden. Para los alimentos BEDCA se usa
   la energía de BEDCA en crudo ÷ cocinado, que es lo que mantiene las kcal del plan al comprar en crudo. */
const APPROX_YIELDS = {
  'f-23':[90,'aproximado: CIQUAL 2020 boniato crudo (4101, 81 kcal) ÷ boniato asado de la base (90 kcal); CIQUAL no tiene asado'],
  'bedca-1009':[340,'aproximado: BEDCA arroz integral crudo (384 kcal) ÷ hervido (112 kcal); CIQUAL da menos (≈ 190) con su arroz más seco'],
  'bedca-1076':[285,'aproximado: BEDCA pasta integral cruda (346 kcal) ÷ hervida (121 kcal); CIQUAL da menos (≈ 195)']
};
const MEASURES = {waist:'Cintura', hip:'Cadera', chest:'Pecho', arm:'Brazo (relajado)', thigh:'Muslo', calf:'Gemelo'};
const DEFAULT_SETTINGS = {clientPageUrl:'', coachName:'JR Training Performance', coachPhone:'', measures:['waist','hip','chest','arm','thigh'], showMacrosToClient:false, mealStructure:null, comp:50, reviewDay:'MO', reviewTime:'09:00', trendStep:5, keepTol:0.25, appUrl:'', allowSwaps:true};
const REVIEW_DAYS = {MO:'Lunes',TU:'Martes',WE:'Miércoles',TH:'Jueves',FR:'Viernes',SA:'Sábado',SU:'Domingo'};
const CHECKIN = {e:'Energía',h:'Hambre',s:'Sueño',c:'Cumplimiento del plan'};

/* Tipos de comida: cada tipo usa una plantilla de alimentos de MEALS y una etiqueta de uso.
   Las comidas «training» (pre y post-entreno) no se incluyen en el día de descanso: su porcentaje
   se reparte proporcionalmente entre las demás. */
const MEAL_TYPES = {
  breakfast:{label:'Desayuno', tpl:0, tag:'breakfast'},
  snack:{label:'Media mañana / tentempié', tpl:1, tag:'snack'},
  lunch:{label:'Comida', tpl:2, tag:'lunch'},
  afternoon:{label:'Merienda', tpl:3, tag:'snack'},
  dinner:{label:'Cena', tpl:4, tag:'dinner'},
  pre:{label:'Pre-entreno', tpl:3, tag:'snack', training:true},
  post:{label:'Post-entreno', tpl:3, tag:'snack', training:true},
  late:{label:'Recena', tpl:1, tag:'snack'}
};
const LEGACY_MEAL_TYPE = {breakfast:'breakfast',snack1:'snack',lunch:'lunch',snack2:'afternoon',dinner:'dinner'};
const STRUCTURE_PRESETS = {
  '3':[['Desayuno','breakfast',30,'08:30'],['Comida','lunch',40,'14:00'],['Cena','dinner',30,'21:00']],
  '4':[['Desayuno','breakfast',25,'08:30'],['Comida','lunch',35,'14:00'],['Merienda','afternoon',15,'18:00'],['Cena','dinner',25,'21:00']],
  '5':[['Desayuno','breakfast',20,'08:30'],['Media mañana','snack',10,'11:30'],['Comida','lunch',30,'14:00'],['Merienda','afternoon',10,'18:00'],['Cena','dinner',30,'21:00']],
  '6':[['Desayuno','breakfast',20,'08:00'],['Media mañana','snack',10,'11:00'],['Comida','lunch',25,'14:00'],['Pre-entreno','pre',10,'17:30'],['Post-entreno','post',15,'19:30'],['Cena','dinner',20,'21:30']]
};
const presetStructure = key => STRUCTURE_PRESETS[key].map(([name,type,share,time])=>({name,type,share,time}));
const FASTING = {
  none:{label:'Sin ayuno', h:0}, '12:12':{label:'12:12 · ventana de 12 h', h:12}, '14:10':{label:'14:10 · ventana de 10 h', h:10},
  '16:8':{label:'16:8 · ventana de 8 h', h:8}, '18:6':{label:'18:6 · ventana de 6 h', h:6}, '20:4':{label:'20:4 · ventana de 4 h', h:4},
  custom:{label:'Ventana personalizada', h:null}
};
const DEFAULT_FASTING = {mode:'none', start:'12:00', end:'20:00', notes:''};
const DAY_LABELS = {all:'', train:'Día de entrenamiento', rest:'Día de descanso'};
/* 1.25.0 · Semana completa: 7 días (id wk0…wk6) con `kind` 'train' o 'rest'. Todo lo que antes miraba day.id mira dayKind(day). */
const WEEK_NAMES=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const dayKind = day => day.kind||day.id;
/* Guías por deporte, corte de peso y suplementos (guias.js). */
const G = window.JRGuides;
const sportOf = client => (G&&client?.sport)?G.SPORTS[client.sport]||null:null;
const profileOf = client => {const sp=sportOf(client);return sp?G.PROFILES[sp.profile]:null;};

let state = loadState();
/* ===== Sincronización entre dispositivos sin servidor =====
   Cada registro guarda cuándo cambió (updatedAt) y los borrados se apuntan en state.deleted. Al combinar la copia
   de otro dispositivo gana la versión más reciente de cada cliente, plan, alimento o plantilla, y los pesajes de
   un mismo cliente se suman (no se pierden los importados en el móvil ni los del PC). */
const SYNC_LISTS = ['clients','diets','foods','templates'];
let syncSnap = new Map();
// 1.19.0: además de updatedAt, cada registro guarda cuándo cambió cada campo (x._f = {campo: fecha}).
// Así, si en el móvil se editan las notas y en el PC se añade un pesaje al mismo cliente, al combinar se conservan las dos cosas.
const SYNC_META = new Set(['updatedAt','_f']);
function syncFields(x){const o={};Object.keys(x).forEach(k=>{if(!SYNC_META.has(k))o[k]=JSON.stringify(x[k]);});return o;}
function stampChanges(){
  const now=new Date().toISOString();const seen=new Map();const first=!syncSnap.size;
  SYNC_LISTS.forEach(l=>(state[l]||[]).forEach(x=>{if(!x||!x.id)return;const k=`${l}:${x.id}`;const cur=syncFields(x);
    if(!first){const prev=syncSnap.get(k);
      if(prev===undefined){if(!String(x.id).startsWith('bedca-'))x.updatedAt=now;}
      else{const changed=[...new Set([...Object.keys(prev),...Object.keys(cur)])].filter(f=>prev[f]!==cur[f]);
        if(changed.length){if(!x._f)x._f={_base:String(x.updatedAt||x.createdAt||'')};changed.forEach(f=>{x._f[f]=now;});x.updatedAt=now;}}}
    seen.set(k,cur);}));
  syncSnap=seen;
}
function markDeleted(l,id){if(!id)return;state.deleted=(state.deleted||[]).filter(d=>!(d.l===l&&d.id===id));state.deleted.push({l,id,at:new Date().toISOString()});if(state.deleted.length>3000)state.deleted=state.deleted.slice(-3000);}
function syncMerge(data){
  const stamp=x=>String(x?.updatedAt||x?.createdAt||'');
  const del=new Map();[...(state.deleted||[]),...(Array.isArray(data.deleted)?data.deleted:[])].forEach(d=>{if(d&&d.id&&d.l){const k=`${d.l}:${d.id}`;if(!del.has(k)||String(del.get(k).at)<String(d.at))del.set(k,d);}});
  const gone=(l,x)=>{const d=del.get(`${l}:${x.id}`);return !!d&&String(d.at)>=stamp(x);};
  const unionById=(a,b,l)=>{const m=new Map();[...(a||[]),...(b||[])].forEach(e=>{if(e&&e.id&&!del.has(`${l}:${e.id}`)&&!m.has(e.id))m.set(e.id,e);});return [...m.values()];};
  // Campo a campo: gana el valor cambiado más tarde. Sin fecha de campo (copias anteriores a 1.19.0) cuenta la del registro.
  const fstamp=(x,f)=>String(x._f?.[f]||x._f?._base||stamp(x));
  const mergeRecord=(cur,x)=>{
    const out={},fs={};let base=String(cur._f?._base||'');if(String(x._f?._base||'')>base)base=String(x._f._base);
    [...new Set([...Object.keys(cur),...Object.keys(x)])].filter(f=>!SYNC_META.has(f)).forEach(f=>{
      const a=fstamp(cur,f),b=fstamp(x,f);const src=b>a?x:cur;if(f in src)out[f]=src[f];fs[f]=b>a?b:a;});
    out._f={_base:base,...fs};const s1=stamp(cur),s2=stamp(x);out.updatedAt=s2>s1?s2:s1;return out;};
  const res={added:0,updated:0,removed:0};
  SYNC_LISTS.forEach(l=>{
    const mine=state[l]||(state[l]=[]);const idx=new Map(mine.map((x,i)=>[x.id,i]));
    (Array.isArray(data[l])?data[l]:[]).forEach(raw=>{if(!raw||!raw.id||gone(l,raw))return;const x=JSON.parse(JSON.stringify(raw));
      if(!idx.has(x.id)){mine.push(x);idx.set(x.id,mine.length-1);res.added++;return;}
      const i=idx.get(x.id),cur=mine[i];const win=mergeRecord(cur,x);
      if(l==='clients'){win.weightHistory=unionById(cur.weightHistory,x.weightHistory,'weights');win.offplan=unionById(cur.offplan,x.offplan,'offplan');syncClientWeight(win);}
      if(JSON.stringify(syncFields(win))!==JSON.stringify(syncFields(cur)))res.updated++;
      mine[i]=win;});
    const before=mine.length;state[l]=mine.filter(x=>!gone(l,x));res.removed+=before-state[l].length;
  });
  state.deleted=[...del.values()].sort((a,b)=>String(a.at).localeCompare(String(b.at))).slice(-3000);
  if(data.settings&&String(data.settingsAt||'')>String(state.settingsAt||'')){state.settings={...state.settings,...data.settings};state.settingsAt=data.settingsAt;}
  return res;
}
let toastTimer;
let editingDietId = null;
let currentDiet = null;

function loadState(){
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed && Array.isArray(parsed.clients) && Array.isArray(parsed.foods) && Array.isArray(parsed.diets)) return normalizeState(parsed);
  } catch (error) { console.warn('No se pudieron cargar los datos guardados:', error); }
  return normalizeState({clients:[],diets:[],foods:DEFAULT_FOODS.map(f=>({...f,tags:[...f.tags]}))});
}
/* Completa datos de versiones anteriores: ajustes por defecto y alimentos BEDCA que falten.
   Si el profesional editó un alimento BEDCA, se conserva su versión. */
/* 1.22.0 · Defensa ante datos dañados o muy antiguos (copias a medias, ediciones a mano, importaciones raras):
   descarta lo que no es un registro válido y rellena lo mínimo para que ninguna pantalla se rompa. No inventa valores clínicos. */
function sanitizeRecords(s){
  const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const clean=l=>{s[l]=(Array.isArray(s[l])?s[l]:[]).filter(x=>isObj(x)&&x.id!==undefined&&x.id!==null&&x.id!=='');s[l].forEach(x=>{x.id=String(x.id);});};
  ['clients','diets','foods','templates'].forEach(clean);
  s.clients.forEach(c=>{if(typeof c.name!=='string'||!c.name.trim())c.name='Sin nombre';
    ['weightHistory','offplan','excludedFoods','allergens','dislikes'].forEach(k=>{if(c[k]!==undefined&&!Array.isArray(c[k]))c[k]=[];});
    if(Array.isArray(c.weightHistory))c.weightHistory=c.weightHistory.filter(isObj);if(Array.isArray(c.offplan))c.offplan=c.offplan.filter(isObj);
    ['goal','sex','sport','notes','training','preferences','restrictions'].forEach(k=>{if(c[k]!==undefined&&typeof c[k]!=='string')c[k]='';});});
  s.foods.forEach(f=>{if(typeof f.name!=='string'||!f.name.trim())f.name='Alimento sin nombre';['kcal','p','c','f'].forEach(k=>{f[k]=Number.isFinite(Number(f[k]))?Number(f[k]):0;});if(!Array.isArray(f.tags))f.tags=[];});
  s.diets.forEach(d=>{if(typeof d.name!=='string')d.name='Plan';
    if(d.days!==undefined&&!Array.isArray(d.days))delete d.days;
    if(Array.isArray(d.days)){d.days=d.days.filter(isObj);d.days.forEach(day=>{day.meals=(Array.isArray(day.meals)?day.meals:[]).filter(isObj);day.meals.forEach(m=>{m.options=(Array.isArray(m.options)?m.options:[]).filter(isObj);m.options.forEach(o=>{o.ingredients=(Array.isArray(o.ingredients)?o.ingredients:[]).filter(isObj);});});});}
    else if(d.meals!==undefined&&!Array.isArray(d.meals))d.meals=[];
    else if(Array.isArray(d.meals)){d.meals=d.meals.filter(isObj);d.meals.forEach(m=>{m.options=(Array.isArray(m.options)?m.options:[]).filter(isObj);m.options.forEach(o=>{o.ingredients=(Array.isArray(o.ingredients)?o.ingredients:[]).filter(isObj);});});}});
}
function normalizeState(s){
  sanitizeRecords(s);
  s.settings={...DEFAULT_SETTINGS,...(s.settings&&typeof s.settings==='object'?s.settings:{})};
  if(!Array.isArray(s.settings.measures))s.settings.measures=[...DEFAULT_SETTINGS.measures];
  if(!Array.isArray(s.settings.mealStructure)||!s.settings.mealStructure.length)s.settings.mealStructure=presetStructure('5');
  const have=new Set(s.foods.map(f=>f.id));
  BEDCA_FOODS.forEach(f=>{if(!have.has(f.id))s.foods.push({...f,tags:[]});});
  // 1.16.0: alimentos añadidos al final de la base JR (f-43…). Se añaden si faltan y no se borraron a propósito.
  const goneFoods=new Set((Array.isArray(s.deleted)?s.deleted:[]).filter(d=>d&&d.l==='foods').map(d=>d.id));
  DEFAULT_FOODS.forEach(b=>{if(!have.has(b.id)&&!goneFoods.has(b.id)){s.foods.push({...b,tags:[...b.tags]});have.add(b.id);}});
  // 1.29.1: rendimiento crudo→cocinado estimado con CIQUAL 2020 (ANSES) para los cocinados de la base. Solo si el
  // profesional no ha puesto el suyo, y una sola vez (si luego lo borra, no vuelve).
  if(!s.settings.yieldsV1){Object.entries(CIQUAL_YIELDS).forEach(([id,[y,src]])=>{const f=s.foods.find(x=>x.id===id);if(f&&!(f.yieldPer100>0)){f.yieldPer100=y;f.yieldSrc=src;}});s.settings.yieldsV1=true;}
  if(!s.settings.yieldsV2){Object.entries(APPROX_YIELDS).forEach(([id,[y,src]])=>{const f=s.foods.find(x=>x.id===id);if(f&&!(f.yieldPer100>0)){f.yieldPer100=y;f.yieldSrc=src;}});s.settings.yieldsV2=true;}
  // 1.30.0: con fecha de nacimiento, la edad (que usa el cálculo de kcal) se mantiene al día.
  (s.clients||[]).forEach(c=>{if(c&&c.birthDate){const a=ageFrom(c.birthDate);if(a>=10&&a<=100&&a!==Number(c.age))c.age=a;}});
  if(!Array.isArray(s.templates))s.templates=[];
  if(!Array.isArray(s.deleted))s.deleted=[];
  // 1.11.1: la página del cliente pasa de Netlify (subidas en pausa) a Cloudflare, que se actualiza sola con la app.
  // Solo cambia esa dirección exacta; los enlaces ya enviados siguen funcionando en Netlify.
  if(/^https:\/\/jr-trainingperformance-nutri\.netlify\.app\/(cliente\.html)?$/.test(String(s.settings.clientPageUrl||''))&&!s.settings.clientPageMoved){
    s.settings.clientPageUrl='https://jr-nutricion.pages.dev/cliente.html';s.settings.clientPageMoved=true;s.settingsAt=new Date().toISOString();s.__movedClientPage=true;}
  // 1.15.0: de Cloudflare (bloqueado por LaLiga durante los partidos) a GitHub Pages. Solo esas direcciones exactas, una vez.
  if(/^https:\/\/(jr-trainingperformance-nutri\.netlify\.app|jr-nutricion\.pages\.dev)\/(cliente\.html)?$/.test(String(s.settings.clientPageUrl||''))&&!s.settings.clientPageMovedGH){
    s.settings.clientPageUrl='https://javiramosbernal91-max.github.io/jr-nutricion-web/cliente.html';s.settings.clientPageMovedGH=true;s.settingsAt=new Date().toISOString();s.__movedClientPage=true;}
  if(/^https:\/\/jr-nutricion\.pages\.dev\/?$/.test(String(s.settings.appUrl||'')))s.settings.appUrl='';
  // Base JR: la unidad de los alimentos base no editados sigue a la base (1.9.0: claras en ml).
  DEFAULT_FOODS.forEach(b=>{const f=s.foods.find(x=>x.id===b.id);if(f&&!f.edited&&f.name===b.name&&f.unit!==b.unit)f.unit=b.unit;});
  seedRecipeLibrary(s);
  s.diets.forEach(migrateDiet);
  return s;
}
/* Biblioteca de recetas fitness (recetas.js): se añaden las que falten. Las kcal y macros por 100 g se
   calculan con los alimentos de la base (suma de ingredientes en crudo); nunca se escriben a mano.
   Si el profesional edita una receta de la biblioteca, se conserva su versión. */
function seedRecipeLibrary(s){
  // Se ejecuta al cargar el estado, antes de otras constantes: todo lo que usa va definido aquí dentro.
  const RECIPE_MOMENT_TAGS={breakfast:['breakfast'],main:['lunch','dinner'],snack:['snack'],post:['snack'],dessert:['snack']};
  const round1=n=>Math.round(n*10)/10;
  const lib=Array.isArray(window.JR_RECIPES)?window.JR_RECIPES:[];if(!lib.length)return;
  const byId=new Map(s.foods.map(f=>[f.id,f]));
  const rank=f=>String(f.id).startsWith('f-')?0:f.source==='BEDCA'?1:2;
  const byName=new Map();[...s.foods].sort((a,b)=>rank(a)-rank(b)).forEach(f=>{if(!byName.has(f.name))byName.set(f.name,f);});
  const extra=window.JR_RECIPE_EXTRA_TAGS||{};
  lib.forEach(r=>{
    const id=`rec-${r.id}`;const tg=[...(extra[r.id]||[]),...(Array.isArray(r.tags)?r.tags:[])];const flags={quick:!!r.quick||tg.includes('quick'),tupper:!!r.tupper||tg.includes('tupper'),season:Array.isArray(r.season)?[...r.season]:[]};
    const existing=byId.get(id);
    if(existing){if(existing.library&&!existing.edited&&existing.recipe)Object.assign(existing.recipe,flags);return;}
    const items=r.items.map(([n,g])=>{const f=byName.get(n);return f?{foodId:f.id,grams:g}:null;});
    if(items.some(x=>!x)){console.warn('Receta de la biblioteca omitida (falta un ingrediente):',r.id);return;}
    const t=items.reduce((a,it)=>{const f=byId.get(it.foodId);const k=it.grams/100;a.kcal+=f.kcal*k;a.p+=f.p*k;a.c+=f.c*k;a.f+=f.f*k;a.w+=it.grams;return a;},{kcal:0,p:0,c:0,f:0,w:0});
    s.foods.push({id,name:r.name,category:'other',unit:'g',kcal:round1(t.kcal*100/t.w),p:round1(t.p*100/t.w),c:round1(t.c*100/t.w),f:round1(t.f*100/t.w),
      tags:[...new Set(r.moments.flatMap(m=>RECIPE_MOMENT_TAGS[m]||[]))],source:'recipe',library:true,
      recipe:{items,finalWeight:null,portions:1,notes:r.steps.map((x,i)=>`${i+1}. ${x}`).join('\n'),moments:[...r.moments],diet:[...(r.diet||[])],...flags}});
    byId.set(id,s.foods.at(-1));
  });
}
/* Dietas de versiones anteriores (diet.meals) → modelo por días (diet.days). */
function migrateDiet(d){
  if(!Array.isArray(d.days)){
    d.days=[{id:'all',label:'',targets:d.targets||{},meals:(d.meals||[]).map(m=>({...m,type:m.type||LEGACY_MEAL_TYPE[m.id]||'snack',time:m.time||''}))}];
    delete d.meals;
  }
  d.days.forEach(day=>day.meals.forEach(m=>{if(!m.type)m.type=LEGACY_MEAL_TYPE[m.id]||'snack';if(m.time===undefined)m.time='';}));
  d.fasting={...DEFAULT_FASTING,...(d.fasting||{})};
  if(!Array.isArray(d.freeMeals))d.freeMeals=[];
  if(!Array.isArray(d.supplements))d.supplements=[];
  if(!d.targets)d.targets={...d.days[0].targets};
  return d;
}
function saveState(){
  stampChanges();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (error) { toast('No se pudo guardar. Comprueba el espacio disponible del navegador.'); console.error(error); }
  updateMetrics();
  if(window.JRCloud)JRCloud.schedule();
}
function toast(message){
  const el=$('#toast'); el.textContent=message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function foodById(id){return state.foods.find(f=>f.id===id);}
function foodByName(name){return state.foods.find(f=>f.name===name);}
function initials(name=''){return name.trim().split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()||'').join('')||'JR';}
function categoryName(cat){return ({protein:'Proteínas',carb:'Hidratos',fat:'Grasas',fruitveg:'Frutas y verduras',other:'Otros'})[cat]||'Otros';}
function goalLabel(goal){return GOALS[goal]?.label||goal||'Sin objetivo';}
const isBaseFood = id => String(id).startsWith('f-') || String(id).startsWith('bedca-') || String(id).startsWith('rec-');
function foodSource(f){return f.source==='BEDCA'?'bedca':(f.recipe?'recipe':(String(f.id).startsWith('f-')?'jr':'own'));}
function foodSourceLabel(f){return ({bedca:f.edited?'BEDCA · editado':'BEDCA',jr:'Base JR orientativa',own:f.brand?'Propio · etiqueta':'Propio',recipe:f.library?(f.edited?'Receta JR · editada':'Receta JR'):'Receta propia'})[foodSource(f)];}
/* Peso de una ración de receta: peso final cocinado (si se indicó) o suma de ingredientes en crudo, entre raciones. */
function rationWeight(f){const r=f?.recipe;if(!r)return null;const total=r.finalWeight||(r.items||[]).reduce((a,i)=>a+(Number(i.grams)||0),0);return total/(r.portions||1)||null;}
const foodDisplayName = f => f ? `${f.name}${f.brand?` (${f.brand})`:''}` : '';
/* Búsqueda tolerante: sin tildes ni mayúsculas, palabra a palabra y admitiendo plurales («lentejas» → «lenteja»). */
function textMatches(text,query){
  const hay=normalizeText(text);
  return normalizeText(query).split(/[\s,]+/).filter(Boolean).every(w=>hay.includes(w)||(w.length>3&&w.endsWith('es')&&hay.includes(w.slice(0,-2)))||(w.length>3&&w.endsWith('s')&&hay.includes(w.slice(0,-1))));
}
const normalizeText = t => String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function todayISO(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);}
function formatDate(iso){const d=new Date(`${iso}T12:00:00`);return Number.isNaN(d.getTime())?escapeHtml(iso):d.toLocaleDateString('es-ES');}
function firstName(name=''){return String(name).trim().split(/\s+/)[0]||'';}
function randomToken(){const a=new Uint8Array(9);crypto.getRandomValues(a);return [...a].map(b=>b.toString(36).padStart(2,'0')).join('').slice(0,14);}
/* Alimentos excluidos (alergias, intolerancias o rechazos) marcados en la ficha del cliente.
   El generador nunca los usa y el editor los señala si se añaden a mano. */
/* 1.18.0 · Alérgenos. Los 14 de declaración obligatoria en la UE (Reglamento (UE) 1169/2011, anexo II).
   Se detectan de forma ORIENTATIVA por el nombre del alimento (y en las recetas, por sus ingredientes); el profesional
   puede corregirlos en cada alimento. Ante la duda se marca (mejor excluir de más). Los platos preparados y productos de
   marca pueden llevar alérgenos que no aparecen en el nombre: revisar siempre la etiqueta. */
const ALLERGENS = {gluten:'Gluten',crustaceos:'Crustáceos',huevo:'Huevo',pescado:'Pescado',cacahuete:'Cacahuete',soja:'Soja',leche:'Leche y derivados',frutos:'Frutos de cáscara',apio:'Apio',mostaza:'Mostaza',sesamo:'Sésamo',sulfitos:'Sulfitos',altramuces:'Altramuces',moluscos:'Moluscos'};
const ALLERGEN_RULES = {
  gluten:/\b(trigo|pan|panes|pasta|cebada|centeno|avena|espelta|kamut|harina|galletas?|bizcocho|cereales?|cuscus|semola|seitan|pita|rebozad[oa]s?|empanad[oa]s?|empanadillas?|cerveza|magdalenas?|croissant|pizza|bollos?|bolleria|muesli|biscotes?|picatostes?|tostadas?|fideos?|macarrones|espaguetis?|lasana|canelones|crackers?|barritas?|tartas?|pastel|churros?|donuts?|crepes?|gofres?|hojaldre|sandwich|bocadillos?|wraps?|croquetas?|tortitas proteicas|mug cake|muffins?)\b/,
  leche:/\b(leche|lacteos?|yogur|yogures|queso|quesos|requeson|cottage|nata|mantequilla|skyr|kefir|cuajada|natillas|flan|batidos?|helados?|suero|whey|lactosa|mousse|bechamel|chocolate|caseina|ghee|cheesecake|croquetas?)\b/,
  huevo:/\b(huevos?|clara|claras|yema|yemas|tortilla|mayonesa|merengue|bizcocho|flan|natillas|magdalenas?|rebozad[oa]s?|crepes?|gofres?|muffins?|mug cake|croquetas?|tortitas de avena|tortitas proteicas)\b/,
  pescado:/\b(pescados?|merluza|bacalao|salmon|atun|bonito|sardinas?|caballa|truchas?|lubina|dorada|rape|lenguado|pez espada|emperador|boquerones?|anchoas?|gallo|abadejo|panga|rodaballo|mero|besugo|palometa|jurel|arenque|surimi|salmonete|congrio|carpa|perca|tilapia|bacaladilla|caviar|huevas|poke)\b/,
  crustaceos:/\b(gambas?|langostinos?|cigalas?|cangrejos?|langosta|bogavante|necoras?|centollo|camarones?|quisquillas?|percebes?|crustaceos?|surimi)\b/,
  moluscos:/\b(mejillon(es)?|almejas?|berberechos?|calamar(es)?|pulpo|sepia|chipirones?|vieiras?|ostras?|navajas?|caracol(es)?|moluscos?|chopitos?|chocos?)\b/,
  cacahuete:/\b(cacahuetes?|mani)\b/,
  frutos:/\b(almendras?|avellanas?|nuez|nueces|anacardos?|pistachos?|macadamias?|pecanas?|frutos secos|praline|turron|mazapan)\b/,
  soja:/\b(soja|tofu|edamame|tempeh|miso)\b/,
  sesamo:/\b(sesamo|tahini|tahin|hummus|humus|ajonjoli)\b/,
  apio:/\bapio\b/,
  mostaza:/\bmostaza\b/,
  sulfitos:/\b(vino|vinagre|sidra|cerveza|orejones?|pasas|desecad[oa]s?|deshidratad[oa]s?)\b/,
  altramuces:/\b(altramuz|altramuces|lupino)\b/
};
const allergenText = s => String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')
  .replace(/(leche|bebida|batido|yogur|postre)( fermentad[oa])? de (soja|almendras?|coco|avena|arroz)/g,' $3 ')   // bebidas vegetales: no son leche (sí soja/frutos/avena)
  .replace(/tortillas? de (maiz|trigo)/g,' $1 ').replace(/tortitas de (arroz|maiz)/g,' ').replace(/nuez moscada/g,' ').replace(/crema de cacahuete/g,' cacahuete ');
const allergenMemo = new Map();
function detectAllergens(text){const t=allergenText(text);if(allergenMemo.has(t))return allergenMemo.get(t);const r=Object.keys(ALLERGEN_RULES).filter(k=>ALLERGEN_RULES[k].test(t));allergenMemo.set(t,r);return r;}
function foodAllergens(f,depth=0){
  if(!f)return [];
  if(f.allergensEdited&&Array.isArray(f.allergens))return f.allergens.filter(k=>ALLERGENS[k]);
  // Recetas: solo por sus ingredientes (el nombre puede engañar, p. ej. «muffins de huevo» sin harina).
  if(f.recipe&&depth<2){const set=new Set();(f.recipe.items||[]).forEach(it=>foodAllergens(foodById(it.foodId),depth+1).forEach(k=>set.add(k)));return Object.keys(ALLERGENS).filter(k=>set.has(k));}
  return detectAllergens(`${f.name} ${f.brand||''}`);
}
const clientAllergens = client => (Array.isArray(client?.allergens)?client.allergens:[]).filter(k=>ALLERGENS[k]);
const allergenLabels = keys => keys.map(k=>ALLERGENS[k]).filter(Boolean);
function allergenHit(client,f){const a=clientAllergens(client);return a.length?foodAllergens(f).filter(k=>a.includes(k)):[];}
function manualExcluded(client){return Array.isArray(client?.excludedFoods)?client.excludedFoods:[];}
/* 1.21.0 · «No le gusta»: palabras («brócoli», «atún») o grupos («@pescado») que el generador evita por gusto.
   Una palabra coincide con una palabra entera del nombre (singular o plural, sin tildes); las recetas, por su nombre o sus ingredientes. */
const DISLIKE_GROUPS = {
  '@pescado':{label:'Pescado',test:f=>foodAllergens(f).includes('pescado')},
  '@marisco':{label:'Marisco',test:f=>{const a=foodAllergens(f);return a.includes('crustaceos')||a.includes('moluscos');}},
  '@huevo':{label:'Huevo',test:f=>foodAllergens(f).includes('huevo')},
  '@lacteos':{label:'Lácteos',test:f=>foodAllergens(f).includes('leche')},
  '@frutossecos':{label:'Frutos secos',test:f=>{const a=foodAllergens(f);return a.includes('frutos')||a.includes('cacahuete');}},
  '@legumbres':{label:'Legumbres',re:/\b(legumbres?|garbanzos?|lentejas?|alubias?|judias? (blancas?|pintas?|rojas?|secas?)|frijol(es)?|habas?|guisantes?|soja texturizada|edamame|hummus|humus)\b/},
  '@carneroja':{label:'Carne roja',re:/\b(ternera|vaca|buey|cordero|cerdo|lomo|solomillo de cerdo|jamon|cabrito|caballo|carne picada|hamburguesas?)\b/},
  '@cerdo':{label:'Cerdo',re:/\b(cerdo|lomo|jamon|bacon|beicon|panceta|chorizo|salchichon|salchichas?|morcilla|sobrasada|lacon|torreznos?)\b/},
  '@setas':{label:'Setas',re:/\b(setas?|champinones?|hongos?|boletus|niscalos?|shiitake)\b/},
  '@picante':{label:'Picante',re:/\b(picantes?|guindilla|cayena|jalapenos?|chile|chili|sriracha|tabasco)\b/}
};
const dislikeWords = t => normalizeText(t).split(/[^a-z0-9ñ]+/).filter(Boolean);
const sameWord = (a,b) => a===b||a+'s'===b||a+'es'===b||b+'s'===a||b+'es'===a;
const sameTerm = (a,b) => {const x=dislikeWords(a),y=dislikeWords(b);return x.length===y.length&&x.every((w,i)=>sameWord(w,y[i]));};
const dislikeWordMemo = new Map();
function nameWords(name){let w=dislikeWordMemo.get(name);if(!w){w=dislikeWords(name);dislikeWordMemo.set(name,w);}return w;}
function dislikeMatches(term,f,depth=0){
  if(!f)return false;
  const g=DISLIKE_GROUPS[term];
  const own=g?(g.test?g.test(f):g.re.test(allergenText(`${f.name} ${f.brand||''}`))):(()=>{const tw=dislikeWords(term);if(!tw.length)return false;const nw=nameWords(`${f.name} ${f.brand||''}`);return tw.every(w=>nw.some(x=>sameWord(w,x)));})();
  if(own)return true;
  return !!(f.recipe&&depth<2&&(f.recipe.items||[]).some(it=>dislikeMatches(term,foodById(it.foodId),depth+1)));
}
function clientDislikes(client){return Array.isArray(client?.dislikes)?client.dislikes.filter(t=>typeof t==='string'&&t.trim()):[];}
function dislikeLabel(term){return DISLIKE_GROUPS[term]?.label||term;}
function dislikeHit(client,f){return clientDislikes(client).filter(t=>dislikeMatches(t,f));}
function dislikeCount(term){return state.foods.filter(f=>dislikeMatches(term,f)).length;}
function excludedSet(client){const s=new Set(manualExcluded(client));const al=clientAllergens(client).length,dl=clientDislikes(client).length;const pt=dietPatternOf(client);
  if(al||dl||pt)state.foods.forEach(f=>{if((al&&allergenHit(client,f).length)||(dl&&dislikeHit(client,f).length)||(pt&&patternHit(pt,f)))s.add(f.id);});return s;}
/* 1.32.0 · Plantillas por deporte: dejan listo el planificador (semana de entreno/descanso, comidas con pre/post,
   proteína, grasa y diferencia de kcal del descanso). El ajuste del día de entreno sigue saliendo del objetivo del
   cliente. Son un punto de partida: el profesional lo revisa. Días: 0 = lunes … 6 = domingo. */
const SPORT_TEMPLATES={
  team_match:{label:'⚽ Fútbol / baloncesto · partido el domingo',sports:['team'],train:[1,3,4,5,6],restDelta:10,protein:1.7,fatPct:25,structure:'6',
    desc:'Entreno martes, jueves y viernes; sábado (víspera) y domingo (partido) como días de entreno para cargar hidratos; lunes y miércoles, descanso o recuperación.',
    src:'Hidratos 6-8 g/kg la víspera y el día de partido (UEFA, Collins et al., Br J Sports Med 2021); proteína y grasa, ACSM/AND/DC 2016.'},
  racket:{label:'🎾 Pádel / tenis · 4 días',sports:['racket'],train:[0,2,4,5],restDelta:10,protein:1.6,fatPct:25,structure:'5',
    desc:'Lunes, miércoles, viernes y sábado de juego o entreno; el resto, descanso.',src:'ACSM/AND/DC 2016: hidratos según el volumen de cada día.'},
  combat_camp:{label:'🥊 Combate · campamento (6 días)',sports:['boxing','kickboxing','mma','grappling','judo'],train:[0,1,2,3,4,5],restDelta:10,protein:2.0,fatPct:25,structure:'6',
    desc:'Lunes a sábado con entreno (doble sesión si la hay: usa pre y post); domingo, descanso.',src:'ISSN 2025 (deportes de combate): proteína 1,2-2,0 g/kg o más en la bajada y no bajar de 3-4 g/kg de hidratos; déficit moderado fuera de la semana del combate.'},
  strength4:{label:'🏋️ Fuerza / hipertrofia · 4 días',sports:['gym','powerlifting'],train:[0,1,3,4],restDelta:5,protein:1.8,fatPct:25,structure:'6',
    desc:'Lunes, martes, jueves y viernes de pesas; miércoles y fin de semana, descanso.',src:'ISSN 2017 (proteína 1,4-2,0 g/kg) y ACSM/AND/DC 2016.'},
  physique_cut:{label:'💪 Culturismo / estética · definición (5 días)',sports:['aesthetic','bodybuilding'],train:[0,1,2,3,4],restDelta:5,protein:2.2,fatPct:22,structure:'6',
    desc:'Lunes a viernes de entreno; fin de semana, descanso. Proteína alta para conservar músculo.',src:'Helms et al. 2014: 2,3-3,1 g/kg de masa magra, grasa 15-30 % de las kcal y pérdida de 0,5-1 % del peso por semana.'},
  endurance:{label:'🏃 Running / ciclismo · 5 días con tirada larga el domingo',sports:['running','cycling','triathlon'],train:[1,2,3,5,6],restDelta:15,protein:1.6,fatPct:22,structure:'6',
    desc:'Martes a jueves y fin de semana (tirada larga el domingo); lunes y viernes, descanso.',src:'ACSM/AND/DC 2016: hidratos 5-7 g/kg (≈ 1 h/día) a 6-10 g/kg (1-3 h/día); 30-60 g/h durante sesiones de 1-2,5 h.'},
  hybrid:{label:'🔥 CrossFit / Hyrox · 5 días',sports:['hybrid'],train:[0,1,2,4,5],restDelta:10,protein:1.8,fatPct:25,structure:'6',
    desc:'Lunes, martes, miércoles, viernes y sábado; jueves y domingo, descanso.',src:'ACSM/AND/DC 2016 e ISSN 2017.'},
  health:{label:'❤️ Salud general · un solo plan',sports:['health','other'],week:false,protein:1.4,fatPct:30,structure:'4',
    desc:'El mismo plan todos los días, con 4 comidas sencillas.',src:'ACSM/AND/DC 2016; prioriza la adherencia.'}
};
function sportTemplateFor(client){const sp=client?.sport;return Object.keys(SPORT_TEMPLATES).find(k=>SPORT_TEMPLATES[k].sports.includes(sp))||'';}
/* 1.36.0 · Días de entreno por cliente: se recuerdan al generar su plan semanal y se ponen solos al elegirlo en el
   planificador (antes se usaban los del último plan, de cualquier cliente). */
function applyClientTrainDays(){
  const cl=getClient($('#planner-client')?.value);if(!cl||!Array.isArray(cl.trainDays))return;
  document.querySelectorAll('.wk-train').forEach(x=>{x.checked=cl.trainDays.includes(Number(x.value));});
  state.settings.planTrainDays=[...cl.trainDays];
}
function refreshSportTemplateSelect(){
  const sel=$('#sport-template');if(!sel)return;const c=getClient($('#planner-client').value);const rec=sportTemplateFor(c);const cur=sel.value;
  sel.innerHTML=`<option value="">— Elige un deporte para preparar la semana —</option>${Object.entries(SPORT_TEMPLATES).map(([k,t])=>`<option value="${k}">${escapeHtml(t.label)}${k===rec?' ★ su deporte':''}</option>`).join('')}`;sel.value=cur;
}
function applySportTemplate(key){
  const t=SPORT_TEMPLATES[key];if(!t)return;const client=getClient($('#planner-client').value);if(!client){toast('Selecciona primero un cliente.');$('#sport-template').value='';return;}
  const week=t.week!==false;$('#opt-week').checked=week;
  document.querySelectorAll('.wk-train').forEach(x=>{x.checked=week&&t.train.includes(Number(x.value));});
  $('#week-days').classList.toggle('hidden',!week);$('#day-mode').value=week?'train-rest':'single';
  const adj=Number($('#calorie-adjust').value)||0;$('#rest-adjust').value=String(adj-(t.restDelta||0));
  $('#protein-factor').value=String(t.protein);$('#fat-mode').value='pct';$('#fat-value').value=String(t.fatPct);$('#fat-value').step='1';$('#fat-unit').textContent='% de las kcal';
  plannerStructure=presetStructure(t.structure);renderStructureEditor();
  state.settings.planWeek=week;state.settings.planTrainDays=week?[...t.train]:[];
  if(!$('#diet-name').value.trim())$('#diet-name').value=`Plan ${t.label.replace(/^\S+\s/,'').split(' · ')[0].toLowerCase()}`;
  $('#sport-template-note').innerHTML=`${escapeHtml(t.desc)}<br><small>${escapeHtml(t.src)} Ajusta los días a su calendario real antes de generar.</small>`;
  calculateAndRender();toast('Plantilla aplicada: revisa los días, las comidas y las cifras antes de generar.');
}
/* 1.31.0 · Atajos de reparto de macros en el planificador. Solo rellenan proteína y grasa (los hidratos salen de lo que
   queda); se pueden retocar después. Cada uno cita su fuente. */
const MACRO_PRESETS={
  balanced:{label:'Equilibrado',p:1.8,fat:[0.8,'gkg'],src:'Proteína 1,8 g/kg y grasa 0,8 g/kg (valores por defecto de la app; ISSN 2017: 1,4-2,0 g/kg de proteína para personas que entrenan).'},
  highprot:{label:'Alto en proteína',p:2.2,fat:[0.8,'gkg'],src:'Proteína 2,2 g/kg. ISSN 2017: 1,4-2,0 g/kg en general y 2,3-3,1 g/kg en déficit en personas entrenadas y delgadas para conservar músculo.'},
  lowcarb:{label:'Bajo en hidratos (≈ 26 % kcal)',p:2.0,fat:'lowcarb',src:'Hidratos ≈ 26 % de las kcal: límite de las dietas «bajas en hidratos» (Feinman et al., Nutrition 2015). La grasa sube hasta cuadrar. No es una dieta cetogénica.'},
  med:{label:'Mediterráneo',p:1.6,fat:[35,'pct'],src:'Grasa ≈ 35 % de las kcal, sobre todo aceite de oliva virgen extra, frutos secos y pescado (patrón PREDIMED). Prioriza legumbres, verdura, fruta y cereales integrales.'},
  endurance:{label:'Alto en hidratos (resistencia)',p:1.6,fat:[20,'pct'],src:'Grasa 20 % de las kcal, el mínimo recomendado; el resto, hidratos para entrenos largos o de alto volumen (ACSM/AND/DC, posición conjunta 2016: grasa 20-35 %; hidratos 6-10 g/kg en resistencia).'},
  // 1.32.0
  keto:{label:'Cetogénica (keto)',p:1.6,carbsG:30,med:true,src:'Hidratos ≈ 30 g/día, dentro de los 20-50 g/día que definen una dieta cetogénica (Feinman et al., Nutrition 2015; ISSN 2017, dietas y composición corporal). La grasa cubre el resto. Revisa el plan: quita o reduce pan, arroz, pasta y fruta si se pasa de hidratos. Puede bajar el rendimiento en esfuerzos intensos.'},
  highfat:{label:'Alta en grasa (pautada por un médico)',p:1.6,fat:[40,'pct'],med:true,src:'Grasa 40 % de las kcal. Solo si la ha pautado un médico o endocrino (por ejemplo, por un problema hormonal): la app no valora problemas de salud. Prioriza grasas de aceite de oliva, frutos secos, aguacate y pescado azul.'},
  refeed:{label:'Día de recarga (refeed)',p:1.8,fat:[20,'pct'],adj:0,single:true,src:'Kcal a mantenimiento subiendo sobre todo hidratos (grasa 20 %) para 1-2 días por semana en una definición larga (Helms et al. 2014; Peos et al. 2021, pausas en la dieta). Genéralo como un plan aparte y combínalo con el plan de definición.'},
  minicut:{label:'Minicut (definición corta)',p:2.4,fat:[0.7,'gkg'],adj:-25,src:'Déficit del 25 % durante un bloque corto de pocas semanas, con proteína alta (ISSN 2017: 2,3-3,1 g/kg en déficit en personas entrenadas) y sin pasar de ≈ 1 % del peso por semana (Helms et al. 2014). Vigila el rendimiento y el hambre.'}
};
function applyMacroPreset(key){
  const m=MACRO_PRESETS[key];if(!m)return;const client=getClient($('#planner-client').value);
  if(m.med&&!confirm(`${m.label}: este tipo de dieta debe estar pautado y seguido por un médico o endocrino si hay algún problema de salud (hormonal, diabetes con medicación, enfermedad renal o hepática, embarazo, antecedentes de trastornos alimentarios…). La app no puede valorarlo.\n\n¿Aplicarlo?`)){$('#macro-preset').value='';return;}
  if(Number.isFinite(m.adj)){$('#calorie-adjust').value=String(m.adj);if(!$('#opt-week').checked)$('#rest-adjust').value=String(m.adj-10);}
  if(m.single){$('#opt-week').checked=false;$('#week-days').classList.add('hidden');$('#day-mode').value='single';if(!$('#diet-name').value.trim())$('#diet-name').value='Día de recarga';}
  $('#protein-factor').value=String(m.p);
  let val,mode;
  if(m.carbsG){if(!client){toast('Selecciona primero un cliente.');return;}const i=plannerInputs();const t=calculateTargets(client,i.adjust,m.p,0.8,'gkg');
    const pPct=(Number(client.weight)*m.p*4)/t.kcal*100;val=Math.max(40,Math.min(85,Math.round(100-pPct-m.carbsG*4/t.kcal*100)));mode='pct';}
  else if(m.fat==='lowcarb'){if(!client){toast('Selecciona primero un cliente.');return;}const i=plannerInputs();const t=calculateTargets(client,i.adjust,m.p,0.8,'gkg');
    const pPct=(Number(client.weight)*m.p*4)/t.kcal*100;val=Math.max(30,Math.min(65,Math.round(100-26-pPct)));mode='pct';}
  else [val,mode]=m.fat;
  $('#fat-mode').value=mode;$('#fat-mode').dispatchEvent(new Event('change',{bubbles:true}));$('#fat-value').value=String(val);
  ['#protein-factor','#fat-value'].forEach(q=>$(q).dispatchEvent(new Event('input',{bubbles:true})));
  $('#macro-preset-note').textContent=m.src;
  toast(`Reparto «${m.label}» aplicado. Revisa las cifras antes de generar.`);
}
/* 1.31.0 · Tipo de alimentación del cliente: excluye grupos enteros en el generador, los cambios de alimento, las copias
   de plan y los avisos de conflicto (igual que un alérgeno). Las recetas, por sus ingredientes. Revisa siempre las etiquetas. */
const DIET_PATTERNS={omni:'Omnívora',pesc:'Pescetariana (sin carne)',veg:'Vegetariana (sin carne ni pescado)',vegan:'Vegana (sin alimentos de origen animal)'};
const MEAT_RE=/\b(pollo|pavo|ternera|cerdo|lomo|solomillo|cordero|conejo|carnes?|jam[oó]n|fiambre|chorizo|salchich\w*|hamburgues\w*|pechuga|muslo|bacon|beic[oó]n|vaca|buey|cecina|lac[oó]n|panceta|morcilla|sobrasada|salami|mortadela|pat[eé]|h[ií]gado|ri[ñn][oó]n|callos|codillo|chuleta|costilla|pato|oca|perdiz|codorniz|cabrito|avestruz|ciervo|jabal[ií]|caldo de (pollo|carne|ave))\b/i;
const FISH_RE=/\b(merluza|bacalao|salm[oó]n|at[uú]n|sardinas?|caballa|bonito|lenguado|gambas?|langostinos?|mejill[oó]n\w*|pulpo|calamar\w*|sepia|dorada|lubina|trucha|boquer[oó]n\w*|pescad\w*|marisco\w*|rape|anchoas?|abadejo|panga|perca|emperador|pez espada|surimi|almejas?|berberechos?|navajas?|nécoras?|cangrejo|bogavante|anguilas?|carpa|lucio|mújol|arenque|caviar|huevas)\b/i;
function dietPatternOf(c){const p=c?.dietPattern;return p&&p!=='omni'&&DIET_PATTERNS[p]?p:'';}
function animalKinds(f,depth=0){
  if(!f)return new Set();
  if(f.recipe&&depth<2){const k=new Set();(f.recipe.items||[]).forEach(it=>animalKinds(foodById(it.foodId),depth+1).forEach(x=>k.add(x)));return k;}
  const n=`${f.name} ${f.brand||''}`;const g=String(f.group||'');const al=foodAllergens(f);const k=new Set();
  if(!/^huevo/i.test(f.name)&&(MEAT_RE.test(n)||/^C[áa]rnicos/.test(g)))k.add('meat');
  if(FISH_RE.test(n)||/^Pescados/.test(g)||al.some(a=>['pescado','crustaceos','moluscos'].includes(a)))k.add('fish');
  if(al.includes('huevo')||/^Huevos/.test(g))k.add('egg');
  if((al.includes('leche')&&!/leche de coco|bebida de (soja|avena|almendra|arroz)/i.test(n))||/^L[áa]cteos/.test(g))k.add('dairy');
  if(/\b(miel|gelatina|jalea real)\b/i.test(n))k.add('other');
  return k;
}
function patternHit(p,f){const k=animalKinds(f);if(!k.size)return false;
  if(p==='pesc')return k.has('meat');if(p==='veg')return k.has('meat')||k.has('fish');if(p==='vegan')return true;return false;}
// Solo los marcados a mano (los excluidos por alérgeno se resumen por alérgeno, no uno a uno).
function excludedNames(client){return manualExcluded(client).map(id=>foodById(id)?.name).filter(Boolean);}
function excludedLabel(client,f){const h=allergenHit(client,f);const d=h.length?[]:dislikeHit(client,f);const pt=dietPatternOf(client);const ph=!h.length&&!d.length&&pt&&patternHit(pt,f);return `${f?.name||''}${h.length?` (alérgeno: ${allergenLabels(h).join(', ')})`:''}${d.length?` (no le gusta: ${d.map(dislikeLabel).join(', ')})`:''}${ph?` (no encaja en su dieta ${DIET_PATTERNS[pt].split(' ')[0].toLowerCase()})`:''}`;}
function dietConflicts(diet){
  const excluded=excludedSet(getClient(diet.clientId));const found=[];
  if(!excluded.size)return found;
  diet.days.forEach(day=>day.meals.forEach(meal=>meal.options.forEach((option,oi)=>option.ingredients.forEach(ing=>{
    const cl=getClient(diet.clientId);
    if(excluded.has(ing.foodId))found.push({meal:`${day.label?`${day.label} · `:''}${meal.name}`,option:oi+1,food:foodById(ing.foodId)?excludedLabel(cl,foodById(ing.foodId)):ing.foodId});
    const f=foodById(ing.foodId);
    if(f?.recipe)(f.recipe.items||[]).forEach(it=>{if(excluded.has(it.foodId))found.push({meal:`${day.label?`${day.label} · `:''}${meal.name}`,option:oi+1,food:`${foodById(it.foodId)?excludedLabel(cl,foodById(it.foodId)):it.foodId} (en la receta «${f.name}»)`});});
  }))));
  (diet.supplements||[]).forEach(sp=>{if(sp.foodId&&excluded.has(sp.foodId))found.push({meal:'Suplementación',option:1,food:foodById(sp.foodId)?.name||sp.name});});
  return found;
}

/* Grasa: en g por kg de peso (por defecto 0,8) o en % de las kcal objetivo. Si la pauta la marca un
   profesional sanitario (p. ej. endocrino), se introduce aquí como número; la app no guarda el motivo. */
function calculateTargets(client, adjustmentOverride, proteinFactorOverride, fatValue, fatMode){
  const weight=Number(client.weight), height=Number(client.height), age=Number(client.age);
  const sex=client.sex==='female'?'female':'male';
  const activity=Number(client.activity)||1.2;
  const bmr=10*weight+6.25*height-5*age+(sex==='male'?5:-161);
  const tdee=bmr*activity;
  const adjustment=Number.isFinite(Number(adjustmentOverride))?Number(adjustmentOverride):(GOALS[client.goal]?.adjustment??0);
  const kcal=tdee*(1+adjustment/100);
  const proteinFactor=Number(proteinFactorOverride)||1.8;
  const protein=weight*proteinFactor;
  const mode=fatMode==='pct'?'pct':'gkg';const fv=Number(fatValue);
  const fatSetting=Number.isFinite(fv)&&fv>0?fv:(mode==='pct'?30:0.8);
  const fat=mode==='pct'?kcal*fatSetting/100/9:weight*fatSetting;
  const carbs=(kcal-protein*4-fat*9)/4;
  return {bmr:round(bmr),tdee:round(tdee),kcal:round(kcal),protein:round(protein),fat:round(fat),carbs:round(carbs),adjustment,proteinFactor,fatMode:mode,fatValue:fatSetting,fatPct:kcal>0?round(fat*9/kcal*100):0,warning:carbs<weight*1.0};
}

function gaussianSolve(matrix, vector){
  const n=vector.length; const a=matrix.map((row,i)=>[...row,vector[i]]);
  for(let col=0;col<n;col++){
    let pivot=col; for(let row=col+1;row<n;row++) if(Math.abs(a[row][col])>Math.abs(a[pivot][col])) pivot=row;
    if(Math.abs(a[pivot][col])<1e-9) return null;
    [a[col],a[pivot]]=[a[pivot],a[col]];
    const div=a[col][col]; for(let j=col;j<=n;j++) a[col][j]/=div;
    for(let row=0;row<n;row++) if(row!==col){const factor=a[row][col];for(let j=col;j<=n;j++)a[row][j]-=factor*a[col][j];}
  }
  return a.map(row=>row[n]);
}
function macroOf(food, grams){
  const factor=Number(grams)/100;
  return {kcal:food.kcal*factor,p:food.p*factor,c:food.c*factor,f:food.f*factor};
}
function sumIngredients(ingredients){
  return ingredients.reduce((acc,item)=>{
    const food=foodById(item.foodId); if(!food)return acc;
    const m=macroOf(food,item.grams); acc.kcal+=m.kcal;acc.p+=m.p;acc.c+=m.c;acc.f+=m.f;return acc;
  },{kcal:0,p:0,c:0,f:0});
}
/* Elige un alimento para un hueco de la comida sin usar nunca alimentos excluidos.
   1) Lista preferente de la comida (sin excluidos). 2) Si no queda ninguno, otro alimento de la
   misma categoría etiquetado para ese momento del día. 3) Cualquiera de la categoría. 4) Ninguno.
   Devuelve {food, substitute} para poder informar al profesional de las sustituciones. */
function pickFood(names, category, tag, index, excluded){
  const allowed=f=>f&&!excluded.has(f.id);
  const preferred=names.map(foodByName).filter(allowed);
  if(preferred.length)return {food:preferred[index%preferred.length],substitute:false};
  const sameCategory=state.foods.filter(f=>f.category===category&&allowed(f)&&!f.review);
  const tagged=sameCategory.filter(f=>(f.tags||[]).includes(tag));
  const notBedca=sameCategory.filter(f=>f.source!=='BEDCA');
  const pool=tagged.length?tagged:(notBedca.length?notBedca:sameCategory);
  return pool.length?{food:pool[index%pool.length],substitute:true}:{food:null,substitute:false};
}
/* Alternativa rápida: alimentos sin cocinar o ya cocinados, fáciles de llevar al trabajo. */
const QUICK_TEMPLATES = {
  morning:{protein:['Skyr natural','Yogur griego 0%','Proteína de suero en polvo','Queso fresco batido 0%','Fiambre de pavo alto en carne'],carb:['Avena','Pan integral','Tortitas de arroz','Plátano'],fat:['Crema de cacahuete 100%','Almendras','Nueces'],fixed:['Plátano','Manzana','Frutos rojos'],fixedGrams:80},
  main:{protein:['Atún al natural escurrido','Pechuga de pollo cocinada','Pechuga de pavo cocinada','Huevo de gallina, hervido, duro','Fiambre de pavo alto en carne'],carb:['Pan integral','Tortitas de arroz','Pan integral','Patata cocida'],fat:['Aguacate','Aceite de oliva virgen extra','Almendras'],fixed:['Tomate','Zanahoria','Pepino','Manzana'],fixedGrams:120}
};
/* Generador pseudoaleatorio con semilla: cada dieta nueva sale distinta, pero la misma semilla reproduce el plan. */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const optionTitle = (o,i) => o.quick?'⚡ Rápida':`Alternativa ${i+1}${o.recipe?' · 🍳':''}`;
/* Cantidades razonables por comida [mínimo, máximo] en g o ml (criterio práctico, no nutricional). Para otros alimentos,
   se usa la categoría. Con comidas muy grandes, los máximos se amplían hasta un 60 % y, si aun así no se llega, se añade
   un segundo alimento o se avisa. */
const FOOD_RULES = {
  'Proteína de suero en polvo':[15,45],'Claras de huevo':[90,360],'Huevo entero':[50,200],'Huevo de gallina, hervido, duro':[50,200],
  'Skyr natural':[100,350],'Yogur griego 0%':[100,350],'Queso fresco batido 0%':[100,350],'Requesón / cottage bajo en grasa':[80,250],
  'Fiambre de pavo alto en carne':[30,120],'Atún al natural escurrido':[50,165],'Tofu firme':[80,250],
  'Arroz blanco seco':[30,130],'Arroz integral seco':[30,130],'Pasta seca':[30,130],'Quinoa seca':[30,120],'Avena':[20,100],
  'Pan integral':[30,120],'Patata cocida':[100,450],'Boniato asado':[100,400],'Tortitas de arroz':[15,75],'Plátano':[60,240],
  'Aceite de oliva virgen extra':[5,20],'Miel':[5,20],'Leche semidesnatada':[100,350],'Bebida de soja sin azúcar':[100,350],'Garbanzo, en conserva':[100,350],'Almendras':[10,35],'Nueces':[10,35],'Crema de cacahuete 100%':[10,30],'Aguacate':[30,150]
};
const CAT_RULES = {protein:[60,250],carb:[25,200],fat:[5,30],fruitveg:[50,300],other:[10,300]};
/* Segundo alimento de hidratos cuando uno solo no basta: siempre de otro tipo (nada de patata + boniato o arroz + quinoa). */
const CARB_GROUP = {'Patata cocida':'tuber','Boniato asado':'tuber','Arroz blanco seco':'grain','Arroz integral seco':'grain','Pasta seca':'grain','Quinoa seca':'grain',
  'Pan integral':'bread','Tortitas de arroz':'bread','Avena':'oat','Plátano':'fruit'};
const COMPANION_CARBS = {main:['Pan integral','Patata cocida','Arroz blanco seco'],light:['Plátano','Avena','Pan integral','Tortitas de arroz'],quick:['Pan integral','Tortitas de arroz','Plátano']};
/* Medida casera del alimento: la del propio alimento (editable) o la orientativa de la base JR. */
function portionSpec(food){
  if(!food)return null;
  if(Array.isArray(food.portion))return Number(food.portion[2])>0?food.portion:null; // [..,0] = sin medida casera
  return (window.JR_PORTIONS||{})[food.name]||null;
}
const portionText = (food,qty) => window.JRPortionText?window.JRPortionText(portionSpec(food),qty):'';
const qtyText = (food,qty) => {const pt=portionText(food,qty);return `${fmt1(qty)} ${food?.unit==='ml'?'ml':'g'}${pt?` (${pt})`:''}`;};
function foodBounds(food,scale=1){const r=FOOD_RULES[food.name]||CAT_RULES[food.category]||CAT_RULES.other;return {min:r[0],max:r[1]*scale};}
/* Redondeo práctico: unidades enteras (tortitas, huevos), 5 g/ml y 10 g/ml en cantidades grandes. */
function roundQty(food,g){
  if(!(g>0))return 0;
  const ps=portionSpec(food);
  if(ps&&Number(ps[3]))return round(Math.max(1,Math.round(g/ps[2]))*ps[2],1);
  const step=g>=200?10:5;
  return Math.max(step,Math.round(g/step)*step);
}
/* Ajuste por mínimos cuadrados con límites (descenso por coordenadas): acerca kcal, proteína, hidratos y grasa
   al objetivo de la comida sin salirse de cantidades razonables. */
function fitMeal(target,foods,fixedM,bounds){
  const T={k:Math.max(60,target.k),p:Math.max(5,target.p),c:Math.max(5,target.c),f:Math.max(3,target.f)};
  const W={k:3,p:3,c:1.5,f:1.5};const K=['k','p','c','f'];
  const A=foods.map(f=>({k:f.kcal/100,p:f.p/100,c:f.c/100,f:f.f/100}));
  const fx={k:fixedM.kcal,p:fixedM.p,c:fixedM.c,f:fixedM.f};
  const x=bounds.map(b=>b.hi<=0?0:Math.max(b.lo,Math.min(b.hi,(b.lo+b.hi)/3)));
  for(let it=0;it<200;it++){
    for(let i=0;i<foods.length;i++){
      if(bounds[i].hi<=0){x[i]=0;continue;}
      let num=0,den=0;
      K.forEach(k=>{let r=fx[k]-T[k];for(let j=0;j<foods.length;j++)if(j!==i)r+=A[j][k]*x[j];num-=W[k]*A[i][k]*r/(T[k]*T[k]);den+=W[k]*A[i][k]*A[i][k]/(T[k]*T[k]);});
      x[i]=den>0?Math.max(bounds[i].lo,Math.min(bounds[i].hi,num/den)):bounds[i].lo;
    }
  }
  return x;
}
/* Error de una opción frente al objetivo de la comida (relativo, con más peso en kcal y proteína). */
function mealError(items,tgt){
  const s=sumIngredients(items);const T={k:Math.max(60,tgt.k),p:Math.max(5,tgt.p),c:Math.max(5,tgt.c),f:Math.max(3,tgt.f)};
  return 3*((s.kcal-T.k)/T.k)**2+3*((s.p-T.p)/T.p)**2+1.5*((s.c-T.c)/T.c)**2+1.5*((s.f-T.f)/T.f)**2;
}
/* Ajuste fino tras redondear: sube o baja cada alimento un paso (5-10 g o una unidad) mientras mejore el cuadre. */
function refineRounded(items,tgt,limits,skip=new Set()){
  let best=mealError(items,tgt);
  for(let it=0;it<40;it++){let improved=false;
    items.forEach(item=>{if(skip.has(item.foodId))return;const f=foodById(item.foodId);if(!f)return;const ps=portionSpec(f);
      const step=f.recipe?10:ps&&Number(ps[3])?ps[2]:(item.grams>=200?10:5);const L=limits[item.foodId]||{lo:0,hi:9999};
      [step,-step].forEach(dlt=>{const g=round(item.grams+dlt,1);if(g<L.lo-0.01||g>L.hi+0.01||g<=0)return;const old=item.grams;item.grams=g;const e=mealError(items,tgt);if(e<best-1e-9){best=e;improved=true;}else item.grams=old;});});
    if(!improved)break;}
  return items;
}
/* Opción con receta: la receta (0,6-1,8 raciones) más, si hace falta, un complemento de proteína, hidratos o grasa
   para que las macros cuadren con la comida (p. ej. receta + pan o + skyr). Devuelve {ingredients, err}. */
function recipeOption(recipe,target,slot,excluded=new Set()){
  const tgt={p:target.p,c:target.c,f:target.f,k:4*target.p+4*target.c+9*target.f};
  const rw=rationWeight(recipe)||300;const main=['lunch','dinner'].includes(slot.type);
  const inRecipe=new Set((recipe.recipe?.items||[]).map(it=>it.foodId));
  // Tipos de hidrato que ya lleva la receta (patata, arroz/pasta, pan…): el complemento será de otro tipo.
  const grp=n=>/patata|boniato/i.test(n)?'tuber':/arroz|pasta|quinoa|cusc/i.test(n)?'grain':/pan |pan$|^pan|tortita/i.test(n)?'bread':/avena/i.test(n)?'oat':null;
  const recipeGroups=new Set((recipe.recipe?.items||[]).map(it=>grp(foodById(it.foodId)?.name||'')).filter(Boolean));
  const first=names=>names.map(foodByName).find(f=>f&&!excluded.has(f.id)&&!inRecipe.has(f.id)&&!(f.category==='carb'&&recipeGroups.has(grp(f.name))))||null;
  const comps=[first(main?['Pechuga de pollo cocinada','Pechuga de pavo cocinada','Atún al natural escurrido']:['Skyr natural','Queso fresco batido 0%','Yogur griego 0%','Claras de huevo']),
    first(main?['Pan integral','Plátano','Patata cocida','Arroz blanco seco']:['Plátano','Pan integral','Avena','Tortitas de arroz']),
    first(main?['Aceite de oliva virgen extra','Aguacate']:['Almendras','Nueces','Crema de cacahuete 100%'])].filter(Boolean);
  const foods=[recipe,...comps];const minScale=Math.min(1,Math.max(0.7,tgt.k/450));
  const bounds=foods.map((f,i)=>i===0?{lo:0.6*rw,hi:Math.min(1200,1.8*rw)}:{lo:0,hi:foodBounds(f).max});
  let x=fitMeal(tgt,foods,{kcal:0,p:0,c:0,f:0},bounds);
  for(let pass=0;pass<3;pass++){let ch=false;foods.forEach((f,i)=>{if(!i||bounds[i].hi<=0)return;const mn=foodBounds(f).min*minScale;
    if(x[i]<mn&&bounds[i].lo<mn){if(x[i]<mn*0.6)bounds[i]={lo:0,hi:0};else bounds[i].lo=mn;ch=true;}});if(!ch)break;x=fitMeal(tgt,foods,{kcal:0,p:0,c:0,f:0},bounds);}
  const items=foods.map((f,i)=>({foodId:f.id,grams:i?roundQty(f,x[i]):Math.max(10,Math.round(x[i]/10)*10)})).filter(it=>it.grams>0);
  const limits={};foods.forEach((f,i)=>{limits[f.id]={lo:bounds[i].lo,hi:bounds[i].hi};});
  refineRounded(items,tgt,limits);
  return {ingredients:items.filter(it=>it.grams>0),err:mealError(items,tgt)};
}
/* ===== Platos del generador (1.10.0) =====
   Cada alternativa es un plato reconocible, no una suma de alimentos sueltos. Componentes: [alternativas, papel, g fijos].
   Papeles: core = base del plato (nunca se quita), opt = se usa solo si hace falta para cuadrar macros,
   fix = cantidad fija (fruta, verdura, tomate). x = qué se puede añadir si con el plato no se llega (p. ej. pan).
   Si un componente principal está excluido en la ficha y no tiene alternativa, el plato no se propone. */
const VEG_MAIN = ['Brócoli','Calabacín','Espinacas','Zanahoria','Judía verde, cruda','Pimiento rojo, crudo'];
const DISHES = {
  breakfast:[
    {n:'Porridge de avena',c:[[['Avena'],'core'],[['Skyr natural','Yogur griego 0%','Queso fresco batido 0%'],'core'],[['Plátano','Frutos rojos','Manzana'],'fix',100],[['Nueces','Almendras','Crema de cacahuete 100%'],'opt']],x:{protein:['Proteína de suero en polvo'],carb:['Plátano']}},
    {n:'Tostadas con huevo y tomate',c:[[['Pan integral'],'core'],[['Huevo entero'],'core'],[['Tomate'],'fix',60],[['Aguacate','Aceite de oliva virgen extra'],'opt']],x:{protein:['Claras de huevo','Fiambre de pavo alto en carne'],carb:['Plátano']}},
    {n:'Tostadas con pavo y tomate',c:[[['Pan integral'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Tomate'],'fix',60],[['Aceite de oliva virgen extra','Aguacate'],'opt']],x:{protein:['Queso fresco batido 0%'],carb:['Plátano']}},
    {n:'Bowl de yogur, avena y fruta',c:[[['Yogur griego 0%','Skyr natural'],'core'],[['Avena'],'core'],[['Frutos rojos','Plátano','Manzana'],'fix',100],[['Almendras','Nueces'],'opt']],x:{protein:['Proteína de suero en polvo']}},
    {n:'Tortitas de arroz con queso batido y fruta',c:[[['Tortitas de arroz'],'core'],[['Queso fresco batido 0%','Requesón / cottage bajo en grasa'],'core'],[['Plátano','Frutos rojos'],'fix',80],[['Crema de cacahuete 100%'],'opt']],x:{protein:['Proteína de suero en polvo']}},
    {n:'Batido de proteína, leche, avena y plátano',c:[[['Proteína de suero en polvo'],'core'],[['Leche semidesnatada','Bebida de soja sin azúcar'],'fix',250],[['Avena'],'core'],[['Plátano'],'fix',120],[['Crema de cacahuete 100%'],'opt']]},
    {n:'Revuelto de claras con tostada',c:[[['Claras de huevo'],'core'],[['Pan integral'],'core'],[['Tomate'],'fix',60],[['Huevo entero'],'opt'],[['Aceite de oliva virgen extra','Aguacate'],'opt']],x:{carb:['Plátano']}}
  ],
  snack:[
    {n:'Yogur con fruta y frutos secos',c:[[['Skyr natural','Yogur griego 0%','Queso fresco batido 0%'],'core'],[['Frutos rojos','Manzana','Plátano'],'fix',100],[['Nueces','Almendras'],'opt'],[['Avena'],'opt']]},
    {n:'Bocadillo de pavo y tomate',c:[[['Pan integral'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Tomate'],'fix',40],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Plátano']}},
    {n:'Bocadillo de atún y tomate',c:[[['Pan integral'],'core'],[['Atún al natural escurrido'],'core'],[['Tomate'],'fix',40],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Manzana']}},
    {n:'Tortitas de arroz con pavo y fruta',c:[[['Tortitas de arroz'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Manzana','Plátano'],'fix',100],[['Aguacate'],'opt']]},
    {n:'Queso batido con fruta',c:[[['Queso fresco batido 0%','Skyr natural','Requesón / cottage bajo en grasa'],'core'],[['Plátano','Manzana','Frutos rojos'],'fix',120],[['Crema de cacahuete 100%','Almendras'],'opt'],[['Avena'],'opt']]},
    {n:'Batido de proteína con plátano',c:[[['Proteína de suero en polvo'],'core'],[['Plátano'],'core'],[['Leche semidesnatada','Bebida de soja sin azúcar'],'opt'],[['Crema de cacahuete 100%'],'opt']]},
    {n:'Tortitas de arroz con atún y tomate',c:[[['Tortitas de arroz'],'core'],[['Atún al natural escurrido'],'core'],[['Tomate'],'fix',60],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Manzana']}},
    {n:'Bocadillo de huevo duro y tomate',c:[[['Pan integral'],'core'],[['Huevo de gallina, hervido, duro'],'core'],[['Tomate'],'fix',50],[['Aceite de oliva virgen extra'],'opt']],x:{protein:['Fiambre de pavo alto en carne']}},
    {n:'Requesón con fruta y nueces',c:[[['Requesón / cottage bajo en grasa'],'core'],[['Manzana','Frutos rojos','Plátano'],'fix',120],[['Nueces','Almendras'],'opt'],[['Miel'],'opt']]},
    {n:'Tostada con aguacate y pavo',c:[[['Pan integral'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Aguacate'],'opt'],[['Tomate'],'fix',40]],x:{carb:['Plátano']}},
    {n:'Vaso de leche con avena y plátano',c:[[['Leche semidesnatada','Bebida de soja sin azúcar'],'core'],[['Avena'],'core'],[['Plátano'],'fix',100]],x:{protein:['Proteína de suero en polvo']}},
    {n:'Skyr con frutos rojos y almendras',c:[[['Skyr natural'],'core'],[['Frutos rojos'],'fix',100],[['Almendras','Nueces'],'opt']],x:{carb:['Avena']}}
  ],
  pre:[
    {n:'Tortitas de arroz con crema de cacahuete y plátano',c:[[['Tortitas de arroz'],'core'],[['Plátano'],'fix',120],[['Crema de cacahuete 100%'],'opt'],[['Queso fresco batido 0%','Skyr natural'],'opt']],x:{protein:['Fiambre de pavo alto en carne']}},
    {n:'Tostada con pavo y plátano',c:[[['Pan integral'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Plátano'],'fix',120],[['Aceite de oliva virgen extra'],'opt']]},
    {n:'Yogur con avena y fruta',c:[[['Skyr natural','Yogur griego 0%'],'core'],[['Avena'],'core'],[['Plátano','Frutos rojos'],'fix',100],[['Almendras'],'opt']]}
  ],
  post:[
    {n:'Batido de proteína, plátano y avena',c:[[['Proteína de suero en polvo'],'core'],[['Plátano'],'core'],[['Avena'],'opt'],[['Leche semidesnatada','Bebida de soja sin azúcar'],'opt']],x:{carb:['Tortitas de arroz']}},
    {n:'Bocadillo de pavo con fruta',c:[[['Pan integral'],'core'],[['Fiambre de pavo alto en carne','Atún al natural escurrido'],'core'],[['Plátano','Manzana'],'fix',120],[['Aceite de oliva virgen extra'],'opt']]},
    {n:'Skyr con avena, fruta y miel',c:[[['Skyr natural','Queso fresco batido 0%'],'core'],[['Avena'],'core'],[['Plátano','Frutos rojos'],'fix',100],[['Miel'],'opt']],x:{protein:['Proteína de suero en polvo']}}
  ],
  main:[
    {n:'Pollo con arroz y verduras',c:[[['Pechuga de pollo cocinada','Pechuga de pavo cocinada'],'core'],[['Arroz blanco seco','Arroz integral seco'],'core'],[VEG_MAIN,'fix',150],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}},
    {n:'Ternera con patata y ensalada',c:[[['Ternera magra cocinada'],'core'],[['Patata cocida','Boniato asado'],'core'],[['Tomate','Lechuga'],'fix',150],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}},
    {n:'Pescado blanco con patata y verduras',c:[[['Merluza','Bacalao'],'core'],[['Patata cocida','Boniato asado'],'core'],[VEG_MAIN,'fix',150],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}},
    {n:'Salmón con boniato y verduras',c:[[['Salmón'],'core'],[['Boniato asado','Patata cocida','Arroz blanco seco'],'core'],[['Espinacas','Brócoli','Calabacín','Espárrago, verde'],'fix',150],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}},
    {n:'Pasta con pollo y tomate',c:[[['Pasta seca'],'core'],[['Pechuga de pollo cocinada','Pechuga de pavo cocinada','Atún al natural escurrido'],'core'],[['Tomate, maduro, pelado y triturado, enlatado','Tomate'],'fix',120],[['Aceite de oliva virgen extra'],'opt']],x:{protein:['Atún al natural escurrido']}},
    {n:'Quinoa con pollo y aguacate',c:[[['Quinoa seca'],'core'],[['Pechuga de pollo cocinada','Pechuga de pavo cocinada'],'core'],[['Espinacas','Tomate','Calabacín'],'fix',150],[['Aguacate','Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}},
    {n:'Tofu salteado con arroz y verduras',c:[[['Tofu firme'],'core'],[['Arroz blanco seco','Arroz integral seco'],'core'],[['Brócoli','Calabacín','Zanahoria','Pimiento rojo, crudo'],'fix',150],[['Aceite de oliva virgen extra'],'opt']]},
    {n:'Pavo a la plancha con patata y verduras',c:[[['Pechuga de pavo cocinada','Pechuga de pollo cocinada'],'core'],[['Patata cocida','Boniato asado'],'core'],[VEG_MAIN,'fix',150],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}}
  ],
  dinner:[
    {n:'Tortilla con patata y ensalada',c:[[['Huevo entero'],'core'],[['Patata cocida'],'core'],[['Tomate','Lechuga'],'fix',150],[['Claras de huevo'],'opt'],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral'],protein:['Claras de huevo']}},
    {n:'Pescado con verduras y pan',c:[[['Merluza','Bacalao','Salmón'],'core'],[['Pan integral'],'core'],[VEG_MAIN,'fix',200],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Patata cocida']}}
  ],
  quickMorning:[
    {n:'Yogur con avena y fruta (para llevar)',c:[[['Skyr natural','Yogur griego 0%','Queso fresco batido 0%'],'core'],[['Avena'],'core'],[['Plátano','Manzana','Frutos rojos'],'fix',100],[['Nueces','Almendras'],'opt']],x:{protein:['Proteína de suero en polvo']}},
    {n:'Bocadillo de pavo (para llevar)',c:[[['Pan integral'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Tomate'],'fix',40],[['Aceite de oliva virgen extra'],'opt']],x:{protein:['Skyr natural'],carb:['Plátano']}},
    {n:'Batido de proteína y plátano',c:[[['Proteína de suero en polvo'],'core'],[['Plátano'],'core'],[['Avena'],'opt'],[['Crema de cacahuete 100%'],'opt']]},
    {n:'Tortitas de arroz con pavo y fruta',c:[[['Tortitas de arroz'],'core'],[['Fiambre de pavo alto en carne'],'core'],[['Manzana','Plátano'],'fix',100],[['Almendras'],'opt']]}
  ],
  quickMain:[
    {n:'Bocadillo de pollo con tomate',c:[[['Pan integral'],'core'],[['Pechuga de pollo cocinada','Pechuga de pavo cocinada'],'core'],[['Tomate'],'fix',80],[['Aceite de oliva virgen extra','Aguacate'],'opt']],x:{carb:['Manzana']}},
    {n:'Ensalada de patata, atún y huevo',c:[[['Patata cocida'],'core'],[['Atún al natural escurrido'],'core'],[['Huevo de gallina, hervido, duro'],'opt'],[['Tomate'],'fix',120],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}},
    {n:'Bocadillo de atún con tomate',c:[[['Pan integral'],'core'],[['Atún al natural escurrido'],'core'],[['Tomate'],'fix',80],[['Aceite de oliva virgen extra'],'opt']],x:{protein:['Huevo de gallina, hervido, duro']}},
    {n:'Ensalada de garbanzos con atún',c:[[['Garbanzo, en conserva'],'core'],[['Atún al natural escurrido'],'core'],[['Tomate','Pimiento rojo, crudo'],'fix',120],[['Aceite de oliva virgen extra'],'opt']],x:{carb:['Pan integral']}}
  ]
};
const DISH_GROUP = {breakfast:'breakfast',snack:'snack',afternoon:'snack',late:'snack',pre:'pre',post:'post',lunch:'main',dinner:'main'};
function dishesFor(type,quick){
  if(quick)return DISHES[['lunch','dinner'].includes(type)?'quickMain':'quickMorning'];
  const g=DISH_GROUP[type]||'snack';return g==='main'&&type==='dinner'?[...DISHES.main,...DISHES.dinner]:DISHES[g];
}
/* Calcula un plato para el objetivo de la comida. variant elige entre las alternativas de cada componente. */
function solveDish(dish,target,excluded,variant=0){
  const tgt={p:target.p,c:target.c,f:target.f,k:4*target.p+4*target.c+9*target.f};
  const scale=Math.min(1.3,Math.max(1,tgt.k/750));const minScale=Math.min(1,Math.max(0.7,tgt.k/450));
  const foods=[],kinds=[],fixedItems=[];
  for(const [alts,role,grams] of dish.c){
    const ok=alts.map(foodByName).filter(f=>f&&!excluded.has(f.id)&&!foods.some(x=>x.id===f.id)&&!fixedItems.some(x=>x.foodId===f.id));
    if(!ok.length){if(role==='core')return null;continue;}
    const f=ok[variant%ok.length];
    if(role==='fix'){
      // La fruta fija se adapta al tamaño de la comida (en un tentempié de 150 kcal, medio plátano, no uno entero).
      const isFruit=['Plátano','Manzana','Frutos rojos','Fresa','Kiwi'].includes(f.name);
      let g=isFruit?grams*Math.min(1,Math.max(0.4,tgt.k/350)):grams;const ps=portionSpec(f);
      if(f.category==='fruitveg'&&ps&&ps[2]>=60)g=Math.max(0.5,Math.round(g/ps[2]*2)/2)*ps[2];else g=Math.max(30,Math.round(g/10)*10);
      fixedItems.push({foodId:f.id,grams:g});}
    else{foods.push(f);kinds.push(role);}
  }
  if(!foods.length)return null;
  const fixedM=sumIngredients(fixedItems);
  const bounds=foods.map((f,i)=>{const b=foodBounds(f,scale);return {lo:kinds[i]==='core'?Math.min(b.min*minScale,b.max):0,hi:b.max};});
  const run=()=>fitMeal(tgt,foods,fixedM,bounds);
  const snap=x=>{let ch=false;foods.forEach((f,i)=>{if(kinds[i]==='core'||bounds[i].hi<=0)return;const mn=foodBounds(f,scale).min*minScale;
    if(x[i]<mn&&bounds[i].lo<mn){if(x[i]<mn*0.6)bounds[i]={lo:0,hi:0};else bounds[i].lo=mn;ch=true;}});return ch;};
  let x=run();for(let p=0;p<3&&snap(x);p++)x=run();
  const kcalOf=xs=>fixedM.kcal+foods.reduce((a,f,i)=>a+f.kcal*xs[i]/100,0);
  const protOf=xs=>fixedM.p+foods.reduce((a,f,i)=>a+f.p*xs[i]/100,0);
  for(const role of ['protein','carb']){
    const short=role==='protein'?(tgt.p-protOf(x))/Math.max(5,tgt.p)>0.1:(tgt.k-kcalOf(x))/tgt.k>0.07;
    const extra=(dish.x?.[role]||[]).map(foodByName).find(f=>f&&!excluded.has(f.id)&&!foods.some(y=>y.id===f.id)&&!fixedItems.some(y=>y.foodId===f.id));
    if(short&&extra){foods.push(extra);kinds.push('opt');bounds.push({lo:0,hi:foodBounds(extra,scale).max});x=run();for(let p=0;p<3&&snap(x);p++)x=run();}
  }
  let items=[...foods.map((f,i)=>({foodId:f.id,grams:roundQty(f,x[i])})),...fixedItems].filter(it=>it.grams>0);
  const limits={};foods.forEach((f,i)=>{limits[f.id]={lo:bounds[i].hi>0?Math.max(bounds[i].lo,1):0,hi:bounds[i].hi};});
  refineRounded(items,tgt,limits,new Set(fixedItems.map(i=>i.foodId)));
  items=items.filter(it=>it.grams>0);
  return {dish:dish.n,ingredients:items,err:mealError(items,tgt)};
}
/* Elige `count` platos distintos para una comida: entre los que mejor cuadran, al azar (para que cada dieta sea distinta). */
function pickDishes(type,target,excluded,rng,count,quick=false,avoid=new Set(),soft=new Set()){
  const cands=[];
  dishesFor(type,quick).forEach(d=>{const v=Math.floor(rng()*6);const r=solveDish(d,target,excluded,v);if(r&&!avoid.has(r.dish)&&!avoid.has(r.ingredients.map(i=>i.foodId).sort().join(',')))cands.push(r);});
  cands.sort((a,b)=>a.err-b.err);
  const good=cands.filter(c=>c.err<=Math.max(0.03,cands[0]?.err*3||0)).slice(0,Math.max(count+2,5));
  for(let i=good.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[good[i],good[j]]=[good[j],good[i]];}
  // Sin repetir: ni el mismo plato ni la misma combinación de alimentos. Los platos de planes anteriores del
  // cliente (soft) solo se usan si no hay suficientes platos nuevos que cuadren.
  const out=[];const sigs=new Set();const sig=c=>c.ingredients.map(i=>i.foodId).sort().join(',');
  const fresh=c=>!soft.has(c.dish);
  [...good.filter(fresh),...cands.filter(c=>fresh(c)&&c.err<=0.12),...good,...cands].forEach(c=>{if(out.length<count&&!out.includes(c)&&!sigs.has(sig(c))){out.push(c);sigs.add(sig(c));}});
  return out;
}

/* slot = {name, type, offsets?, tpl?}. La plantilla de alimentos sale del tipo de comida (o de tpl para la rápida). */
function solveMealIngredients(target, slot, optionIndex, excluded=new Set(), warnings=[], dayLabel=''){
  const type=MEAL_TYPES[slot.type]||MEAL_TYPES.snack;const tpl=slot.tpl||MEALS[type.tpl];const tag=type.tag;const off=slot.offsets||{p:0,c:0,f:0,v:0};
  const where=`${dayLabel?`${dayLabel} · `:''}${slot.name} · ${slot.tpl?'alternativa rápida':`Alternativa ${optionIndex+1}`}`;
  const picks={protein:pickFood(tpl.protein,'protein',tag,off.p+optionIndex,excluded),carb:pickFood(tpl.carb,'carb',tag,off.c+optionIndex+1,excluded),
    fat:pickFood(tpl.fat,'fat',tag,off.f+optionIndex+(slot.type==='breakfast'?0:1),excluded)};
  // Fruta/verdura fija: distinta del alimento de hidratos (evita «plátano + plátano»).
  let fixedPick=pickFood(tpl.fixed,'fruitveg',tag,off.v+optionIndex,excluded);
  for(let k=1;k<=tpl.fixed.length&&fixedPick.food&&fixedPick.food.id===picks.carb.food?.id;k++)fixedPick=pickFood(tpl.fixed,'fruitveg',tag,off.v+optionIndex+k,excluded);
  if(fixedPick.food&&fixedPick.food.id===picks.carb.food?.id)fixedPick={food:null,substitute:false};
  [['proteína',picks.protein],['hidratos',picks.carb],['grasa',picks.fat],['fruta/verdura',fixedPick]].forEach(([label,pick])=>{
    if(!pick.food&&label!=='fruta/verdura'&&!(excluded.lowCarb&&label==='hidratos'))warnings.push(`${where}: no hay ningún alimento de ${label} disponible tras aplicar las exclusiones; se ha omitido.`);
    else if(pick.substitute)warnings.push(`${where}: se ha usado «${pick.food.name}» como sustituto de ${label} por las exclusiones del cliente. Revisa que sea adecuado.`);
  });
  const fixed=fixedPick.food;
  let fixedGrams=tpl.fixedGrams;
  const fps=portionSpec(fixed);
  if(fixed&&fps&&fixed.category==='fruitveg'&&fps[2]>=60)fixedGrams=Math.max(0.5,Math.round(tpl.fixedGrams/fps[2]*2)/2)*fps[2];
  const fixedM=fixed?macroOf(fixed,fixedGrams):{kcal:0,p:0,c:0,f:0};
  const tgt={p:target.p,c:target.c,f:target.f,k:4*target.p+4*target.c+9*target.f};
  const scale=Math.min(1.3,Math.max(1,tgt.k/750));const minScale=Math.min(1,Math.max(0.7,tgt.k/450));
  const foods=[];const roles=[];
  [['protein',picks.protein.food],['carb',picks.carb.food],['fat',picks.fat.food]].forEach(([r,f])=>{if(f&&!foods.some(x=>x.id===f.id)){foods.push(f);roles.push(r);}});
  if(!foods.length)return fixed?[{foodId:fixed.id,grams:fixedGrams}]:[];
  let bounds=foods.map(f=>({lo:0,hi:foodBounds(f,scale).max}));
  const snap=x=>{let changed=false;foods.forEach((f,i)=>{const mn=foodBounds(f,scale).min*minScale;
    if(bounds[i].hi>0&&x[i]<mn&&bounds[i].lo<mn){
      if(x[i]<mn*0.5&&roles[i]!=='protein'){bounds[i]={lo:0,hi:0};}else bounds[i].lo=Math.min(mn,bounds[i].hi);
      changed=true;}});return changed;};
  let x=fitMeal(tgt,foods,fixedM,bounds);
  for(let pass=0;pass<3&&snap(x);pass++)x=fitMeal(tgt,foods,fixedM,bounds);
  const kcalOf=xs=>fixedM.kcal+foods.reduce((a,f,i)=>a+f.kcal*xs[i]/100,0);
  // Si no se llega a las kcal con cantidades razonables, se añade un segundo alimento de hidratos o de proteína.
  const protOf=xs=>fixedM.p+foods.reduce((a,f,i)=>a+f.p*xs[i]/100,0);
  const protShort=xs=>(tgt.p-protOf(xs))/Math.max(5,tgt.p)>0.1;
  for(let extra=0;extra<2&&(Math.abs(kcalOf(x)-tgt.k)/tgt.k>0.07||protShort(x));extra++){
    const sat=r=>foods.some((f,i)=>roles[i]===r&&bounds[i].hi>0&&x[i]>=bounds[i].hi-1);
    const twice=r=>roles.filter(x=>x===r).length>1;
    const role=protShort(x)&&!twice('protein')?'protein':sat('carb')&&!twice('carb')?'carb':sat('protein')&&!twice('protein')?'protein':sat('fat')&&!twice('fat')?'fat':null;if(!role)break;
    let add=null;
    if(role==='carb'){
      const used=new Set(foods.filter((f,i)=>roles[i]==='carb').map(f=>CARB_GROUP[f.name]||f.id));
      const list=COMPANION_CARBS[slot.tpl?'quick':['lunch','dinner'].includes(slot.type)?'main':'light'];
      add=list.map(foodByName).find(p=>p&&!excluded.has(p.id)&&!used.has(CARB_GROUP[p.name]||p.id)&&!foods.some(f=>f.id===p.id)&&p.id!==fixed?.id)||null;
    } else {
      const list=role==='protein'?[...tpl.protein].sort((a,b)=>{const fa=foodByName(a),fb=foodByName(b);return (fa?fa.f/Math.max(1,fa.p):9)-(fb?fb.f/Math.max(1,fb.p):9);}):tpl.fat;
      for(let k=1;k<=list.length+2&&!add;k++){const p=pickFood(list,role,tag,(role==='protein'?off.p:off.f)+optionIndex+k,excluded).food;if(p&&!foods.some(f=>f.id===p.id)&&p.id!==fixed?.id)add=p;}
    }
    if(!add)break;
    foods.push(add);roles.push(role);bounds.push({lo:0,hi:foodBounds(add,scale).max});
    x=fitMeal(tgt,foods,fixedM,bounds);for(let pass=0;pass<3&&snap(x);pass++)x=fitMeal(tgt,foods,fixedM,bounds);
  }
  let items=foods.map((f,i)=>({foodId:f.id,grams:roundQty(f,x[i])})).filter(it=>it.grams>0);
  if(fixed)items.push({foodId:fixed.id,grams:fixedGrams});
  const limits={};foods.forEach((f,i)=>{limits[f.id]={lo:bounds[i].hi>0?Math.max(bounds[i].lo,1):0,hi:bounds[i].hi};});
  refineRounded(items,tgt,limits,new Set(fixed?[fixed.id]:[]));items=items.filter(it=>it.grams>0);
  const got=sumIngredients(items).kcal;
  if((optionIndex===0||slot.tpl)&&Math.abs(got-tgt.k)/tgt.k>0.12)warnings.push(`${where}: con cantidades razonables salen ≈ ${fmt(got)} kcal frente a ${fmt(tgt.k)} kcal de objetivo. ${got<tgt.k?'Valora repartir las kcal en más comidas o añadir un batido o una pieza de fruta.':'Ajusta las cantidades a mano.'}`);
  return items;
}
/* plan = {name, notes, goal, structure:[{name,type,share(%),time}], days:[{id,label,targets}], macro} */
/* 1.33.0 · De temporada: las recetas con temporada solo entran en el generador en su época (las demás, todo el año). */
const recipeInSeason=f=>state.settings.seasonalRecipes===false||!(f.recipe?.season||[]).length||f.recipe.season.includes(window.JR_SEASON_NOW?JR_SEASON_NOW():'');
function recipePool(type,excluded,used,kcalT){
  const mom=MEAL_TO_MOMENT[type]||'main';
  const fits=f=>{if(!(kcalT>0))return true;const rw=rationWeight(f);if(!rw)return true;const r=kcalT/(f.kcal*rw/100);return r>=0.6&&r<=1.8;};
  return state.foods.filter(f=>f.recipe&&f.kcal>0&&recipeInSeason(f)&&(f.recipe.moments||['main']).includes(mom)&&!excluded.has(f.id)&&!(f.recipe.items||[]).some(it=>excluded.has(it.foodId))&&!used.has(f.id)&&fits(f));
}
function pickRecipeFor(type,excluded,rng,used,kcalT){
  const mom=MEAL_TO_MOMENT[type]||'main';
  // Solo recetas cuya ración encaja con las kcal de la comida (0,6-1,8 raciones): evita platos de más de 1 kg.
  const fits=f=>{if(!(kcalT>0))return true;const rw=rationWeight(f);if(!rw)return true;const r=kcalT/(f.kcal*rw/100);return r>=0.6&&r<=1.8;};
  const pool=state.foods.filter(f=>f.recipe&&f.kcal>0&&(f.recipe.moments||['main']).includes(mom)&&!excluded.has(f.id)&&!(f.recipe.items||[]).some(it=>excluded.has(it.foodId))&&!used.has(f.id)&&fits(f));
  return pool.length?pool[Math.floor(rng()*pool.length)]:null;
}
function makeDiet(client, plan){
  const excluded=excludedSet(client);const warnings=[];
  // 1.32.0: con hidratos objetivo muy bajos (< 80 g/día, p. ej. cetogénica) se dejan fuera los alimentos y recetas con
  // más de 10 g de hidratos por 100 g (8 g en fruta y verdura); si no, el generador metería pan, arroz o fruta.
  const lowCarb=plan.days.some(d=>Number(d.targets?.carbs)>0&&Number(d.targets.carbs)<80);
  if(lowCarb){excluded.lowCarb=true;state.foods.forEach(f=>{const c=Number(f.c)||0;if(f.category==='fruitveg'?c>8:c>10)excluded.add(f.id);});
    warnings.push('Plan bajo en hidratos: se han dejado fuera los alimentos con más de 10 g de hidratos por 100 g (pan, arroz, pasta, legumbres, la mayoría de la fruta…). Comprueba el total de hidratos del día y ajústalo a mano si hace falta.');}
  {const pt=dietPatternOf(client);if(pt)warnings.push(`Dieta ${DIET_PATTERNS[pt].toLowerCase()}: se han excluido los alimentos que no encajan.${pt==='vegan'?' Recuerda la suplementación de vitamina B12 y vigila hierro, calcio, yodo, omega-3 y vitamina D (Academy of Nutrition and Dietetics, 2016).':pt==='veg'?' Vigila la vitamina B12, el hierro y el omega-3.':''} Revisa siempre las etiquetas de los productos.`);}
  const seed=Number.isFinite(plan.seed)?plan.seed:Math.floor(Math.random()*2147483647);const rng=mulberry32(seed);const rnd=()=>Math.floor(rng()*997);
  let usedRecipes=new Set();let avoidDishes=plan.avoidDishes||new Set();const avoidRecipes=plan.avoidRecipes||new Set();
  const baseAvoid=avoidDishes;const recentDays=[];
  const days=plan.days.map(day=>{
    // Semana: cada día evita los platos y recetas de los dos días anteriores (variedad sin agotar la base).
    let windowRecipes=new Set();
    if(plan.week){const win=recentDays.slice(-2);avoidDishes=new Set([...baseAvoid,...win.flatMap(r=>[...r.dishes])]);windowRecipes=new Set(win.flatMap(r=>[...r.recipes]));usedRecipes=new Set(windowRecipes);}
    let slots=plan.structure.filter(s=>!(dayKind(day)==='rest'&&MEAL_TYPES[s.type]?.training));
    if(!slots.length)slots=plan.structure;
    const total=slots.reduce((a,s)=>a+Number(s.share||0),0)||1;
    const meals=slots.map((slot,i)=>{
      const share=Number(slot.share)/total;
      const target={p:day.targets.protein*share,c:day.targets.carbs*share,f:day.targets.fat*share};
      const dl=plan.days.length>1?day.label:'';const varied={...slot,offsets:{p:rnd(),c:rnd(),f:rnd(),v:rnd()}};
      // Tres alternativas normales y distintas entre sí (si dos salen con los mismos alimentos, se busca otra combinación).
      // Tres platos distintos que tengan sentido (porridge, tostadas, pollo con arroz…) y cuadren con la comida.
      // Si las exclusiones del cliente dejan menos de tres, se completa con el método por alimentos.
      const sig=ings=>ings.map(x=>x.foodId).sort().join(',');const seen=new Set();
      const options=pickDishes(slot.type,target,excluded,rng,3,false,new Set(),avoidDishes).map((d,oi)=>{seen.add(sig(d.ingredients));return {label:`Alternativa ${oi+1}`,dish:d.dish,ingredients:d.ingredients};});
      for(let oi=options.length;oi<3;oi++){let ings=null;for(let k=0;k<4;k++){const tryI=solveMealIngredients(target,varied,oi+k*3,excluded,k?[]:warnings,dl);if(!ings||!seen.has(sig(tryI))){ings=tryI;if(!seen.has(sig(tryI)))break;}}seen.add(sig(ings));options.push({label:`Alternativa ${oi+1}`,ingredients:ings});}
      if(plan.useRecipes){
        // Receta como alternativa extra: entre varias candidatas se queda la que mejor cuadra (con su complemento).
        const kcalT=(day.targets.kcal||0)*share;let pool=recipePool(slot.type,excluded,new Set([...usedRecipes,...avoidRecipes]),kcalT);if(!pool.length)pool=recipePool(slot.type,excluded,usedRecipes,kcalT);
        for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
        const nRec=pool.length>=3?2:1;
        for(let n=0;n<nRec&&pool.length;n++){
          let best=null;pool.slice(0,8).forEach(r=>{const o=recipeOption(r,target,slot,excluded);if(!best||o.err<best.o.err)best={r,o};});
          if(best){options.push({label:`Alternativa ${options.length+1}`,recipe:true,dish:best.r.name,ingredients:best.o.ingredients});usedRecipes.add(best.r.id);pool=pool.filter(r=>r.id!==best.r.id);}
        }
        if(!options.some(o=>o.recipe))warnings.push(`${dl?`${dl} · `:''}${slot.name}: no hay ninguna receta con una ración adecuada para estas kcal (o sin alimentos excluidos); se mantiene la alternativa normal.`);
      }
      if(plan.quick){
        const qt=QUICK_TEMPLATES[['lunch','dinner'].includes(slot.type)?'main':'morning'];
        const avoid=new Set([...options.map(o=>o.dish).filter(Boolean),...options.map(o=>sig(o.ingredients))]);
        const qd=pickDishes(slot.type,target,excluded,rng,1,true,avoid,avoidDishes)[0];
        options.push(qd?{label:'Rápida',quick:true,dish:qd.dish,ingredients:qd.ingredients}:{label:'Rápida',quick:true,ingredients:solveMealIngredients(target,{...slot,tpl:qt,offsets:{p:rnd(),c:rnd(),f:rnd(),v:rnd()}},0,excluded,warnings,dl)});
      }
      return {id:`m${i+1}`,name:slot.name,type:slot.type,time:slot.time||'',share,selected:0,options};
    });
    if(plan.week)recentDays.push({dishes:new Set(meals.flatMap(m=>m.options.map(o=>o.dish).filter(Boolean))),recipes:new Set([...usedRecipes].filter(x=>!windowRecipes.has(x)))});
    return {id:day.id,...(day.kind?{kind:day.kind}:{}),label:day.label,targets:{...day.targets},meals};
  });
  return {id:uid(),version:2,clientId:client.id,clientName:client.name,goal:plan.goal||client.goal,name:plan.name||'Plan nutricional',notes:plan.notes||'',
    createdAt:new Date().toISOString(),macro:plan.macro||null,days,...(plan.week?{week:{train:[...plan.week.train]}}:{}),targets:{...days[0].targets},fasting:{...DEFAULT_FASTING},freeMeals:[],supplements:[],warnings,
    seed,plan:{structure:plan.structure.map(x=>({...x})),quick:!!plan.quick,useRecipes:!!plan.useRecipes}};
}
/* Totales de las alternativas seleccionadas en un día. */
function activeTotals(day){
  return day.meals.reduce((total,meal)=>{
    const option=meal.options[meal.selected||0]||meal.options[0];
    if(!option)return total;
    const sum=sumIngredients(option.ingredients);
    total.kcal+=sum.kcal;total.p+=sum.p;total.c+=sum.c;total.f+=sum.f;return total;
  },{kcal:0,p:0,c:0,f:0});
}
const dayTitle = day => day.label || 'Plan diario';
/* Ayuno: hora "HH:MM" → minutos; comprobación de ventana (admite ventanas que cruzan medianoche). */
const toMin = t => {const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return m?Number(m[1])*60+Number(m[2]):null;};
const fromMin = m => {m=((Math.round(m)%1440)+1440)%1440;return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;};
function inFastingWindow(fasting,time){
  if(!fasting||fasting.mode==='none')return true;const t=toMin(time),a=toMin(fasting.start),b=toMin(fasting.end);
  if(t===null||a===null||b===null)return true;return a<=b?(t>=a&&t<=b):(t>=a||t<=b);
}
function fastingSummary(f){
  if(!f||f.mode==='none')return '';
  return `${FASTING[f.mode]?.label||'Ayuno'} · comer entre las ${f.start} y las ${f.end}`;
}
/* Impacto estimado de una comida libre: (kcal estimadas − kcal de la comida que sustituye) × veces por semana. */
function freeMealImpact(diet,fm){
  const kcal=Number(fm.kcal);if(!fm.kcal||!Number.isFinite(kcal))return null;
  const day=diet.days[0];const replaced=day.meals.find(m=>m.id===fm.replaces);
  const replacedKcal=replaced?sumIngredients((replaced.options[replaced.selected||0]||replaced.options[0]).ingredients).kcal:0;
  const times=Math.max(1,Number(fm.times)||1);const weekly=(kcal-replacedKcal)*times;
  return {weekly,daily:weekly/7,replacedKcal,replacedName:replaced?.name||''};
}
function getClient(id){return state.clients.find(c=>c.id===id);}
/* Dirección de la app del entrenador (para que el cliente envíe sus registros con un enlace de un toque). */
function appUrl(){
  const s=String(state.settings.appUrl||'').trim();if(/^https:\/\//.test(s))return s.split('#')[0];
  if(/^https?:$/.test(location.protocol)&&!/cliente\.html$/.test(location.pathname))return `${location.origin}${location.pathname.replace(/[^/]*$/,'')}`;
  return 'https://javiramosbernal91-max.github.io/jr-nutricion-web/';
}

function updateMetrics(){
  const setT=(sel,v)=>{const el=$(sel);if(el)el.textContent=v;};setT('#metric-clients',state.clients.length);
  setT('#metric-diets',state.diets.length);setT('#metric-foods',state.foods.length);
  $('#client-count').textContent=`${state.clients.length} cliente(s)`;
  $('#food-count').textContent=`${state.foods.length} alimento(s)`;
}
function showView(view){
  $$('.view').forEach(el=>el.classList.toggle('active',el.id===`view-${view}`));
  $$('.nav-link').forEach(el=>{const on=el.dataset.view===view;el.classList.toggle('active',on);if(on)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  const titles={dashboard:['CENTRO DE CONTROL','Panel nutricional'],clients:['GESTIÓN','Clientes'],planner:['PLANIFICACIÓN','Planificador nutricional'],recipes:['COCINA','Recetas fitness'],foods:['BASE DE DATOS','Alimentos']};
  $('#page-eyebrow').textContent=titles[view][0];$('#page-title').textContent=titles[view][1];
  if(view==='recipes')renderRecipes();if(view==='clients')renderClients();if(view==='foods')renderFoods();if(view==='dashboard')renderDashboard();if(view==='planner')refreshPlannerClientSelect();
}
function renderPendingReviews(){
  const box=$('#pending-reviews');if(!box)return;
  if(!state.clients.length){box.innerHTML='';return;}
  const now=Date.now();
  const rows=state.clients.map(c=>{const h=sortedHistory(c);const last=h.at(-1);const days=last?Math.floor((now-new Date(`${last.date}T12:00:00`).getTime())/86400000):null;return {c,last,days};})
    .filter(r=>r.days===null||r.days>=7).sort((a,b)=>(b.days??999)-(a.days??999));
  const day=REVIEW_DAYS[state.settings.reviewDay]||'Lunes';
  box.innerHTML=`<div class="pending-card"><div class="pending-head"><strong>📅 Revisión semanal</strong><span>Día de revisión: ${escapeHtml(day.toLowerCase())} a las ${escapeHtml(state.settings.reviewTime||'09:00')}</span></div>${rows.length?`<ul>${rows.map(r=>`<li><span>${escapeHtml(r.c.name)}</span><small>${r.days===null?'Sin registros':`Último registro hace ${r.days} días`}</small><button type="button" class="mini-btn" data-action="remind-client" data-id="${escapeHtml(r.c.id)}" title="Abre WhatsApp con el recordatorio escrito">📣 Recordar</button><button type="button" class="mini-btn" data-action="track-client" data-id="${escapeHtml(r.c.id)}">Seguimiento</button></li>`).join('')}</ul>`:'<p class="small-muted">✓ Todos tus clientes tienen un registro de los últimos 7 días.</p>'}</div>`;
}
/* 1.17.0 · Gráficas del cliente (ficha de seguimiento): todo se calcula de sus registros, check-in, comidas fuera del plan y planes. */
function insightsData(client){
  const t=trendAnalysis(client);const ph=client.phase?cutPlan(client):null;
  const plans=state.diets.filter(d=>d.clientId===client.id).map(d=>({t:Date.parse(d.createdAt),kcal:Number(d.days?.[0]?.targets?.kcal)||0,label:d.name}));
  return {entries:client.weightHistory||[],offplan:client.offplan||[],plans,who:'coach',emptyClass:'small-muted',
    cut:ph?{schedule:ph.schedule,start:client.phase.start,startWeight:Number(client.phase.startWeight),target:Number(client.phase.target)}:null,
    rateBand:t.status==='ok'&&Array.isArray(t.range)?{lo:t.range[0],hi:t.range[1],label:'Rango objetivo'}:null};
}
function renderClientInsights(client,box){if(window.JRProgress&&JRProgress.renderInsights&&box)JRProgress.renderInsights(box,insightsData(client));}
/* Panel: cambio de peso de cada cliente en las últimas 4 semanas (solo los que se han pesado en los últimos 35 días). */
function clientsChangeRows(){
  const today=isoDay(todayISO());
  return state.clients.map(c=>{const w=sortedHistory(c).filter(h=>typeof h.weight==='number');const last=w.at(-1);if(!last||today-isoDay(last.date)>35)return null;
    const ref=[...w].reverse().find(h=>isoDay(h.date)<=isoDay(last.date)-28)||w.find(h=>isoDay(last.date)-isoDay(h.date)>=7&&isoDay(last.date)-isoDay(h.date)<=35);
    if(!ref)return null;const days=isoDay(last.date)-isoDay(ref.date);const kg=last.weight-ref.weight;const pct=kg/ref.weight*100;
    return {c,kg,pct,days,from:ref,last};}).filter(Boolean).sort((a,b)=>a.pct-b.pct);
}
function renderClientsChart(){
  const box=$('#clients-chart');if(!box)return;box.innerHTML='';
  const rows=clientsChangeRows();if(!rows.length||!window.JRProgress?.hbarChart){box.classList.add('hidden');return;}
  box.classList.remove('hidden');
  box.innerHTML=`<div class="section-heading"><div><h2>📊 Tus clientes: cambio de peso</h2><p>Últimas 4 semanas (o desde que hay datos), en % del peso. Toca un cliente para ver su seguimiento.</p></div></div><div class="panel-card pc-dash" id="clients-chart-area"></div>`;
  const P=JRProgress.PAL;
  JRProgress.hbarChart($('#clients-chart-area'),{rows:rows.map(r=>({label:r.c.name,v:r.pct,color:r.pct<0?P[0]:P[1],valueLabel:`${signed1(r.pct)} %`,
    tip:[r.c.name,`${signed1(r.kg)} kg (${signed1(r.pct)} %) en ${r.days} días`,`${fmt1(r.from.weight)} → ${fmt1(r.last.weight)} kg · ${goalLabel(r.c.goal)}`],onClick:()=>openTrackingModal(r.c.id)})),
    fmtTick:v=>`${fmt1(v)} %`,legend:[{label:'Baja de peso',color:P[0]},{label:'Sube de peso',color:P[1]}],aria:'Cambio de peso de cada cliente en las últimas 4 semanas'});
}
/* 1.18.0 · Aviso de copia: los datos solo están en este navegador (y Safari puede borrarlos si la web no se abre en días). */
function renderBackupReminder(){
  const box=$('#backup-reminder');if(!box)return;
  let last=null,snooze=null;try{last=localStorage.getItem(BACKUP_KEY);snooze=localStorage.getItem(SNOOZE_KEY);}catch(e){}
  const days=last?Math.floor((Date.now()-Date.parse(last))/86400000):null;
  // 1.30.0: con la sincronización automática con GitHub al día (últimas 48 h), la copia ya está en la nube y no se insiste.
  const synced=window.JRCloud?.enabled?.()&&window.JRCloud.lastSync?.()&&Date.now()-Date.parse(JRCloud.lastSync())<48*3600000;
  const show=state.clients.length>0&&!synced&&(days===null||days>=7)&&!(snooze&&snooze>=todayISO());
  box.classList.toggle('hidden',!show);if(!show){box.innerHTML='';return;}
  box.innerHTML=`<div class="backup-reminder"><span>💾 <strong>${days===null?'Aún no has hecho ninguna copia de seguridad en este aparato.':`Hace ${days} días que no haces copia de seguridad.`}</strong> Tus clientes solo están guardados en este navegador: guarda la copia en Drive, en tu correo o en otro sitio, o activa la <strong>☁ sincronización automática</strong> en ⚙ Ajustes (también sirve de copia).</span><span class="row-actions"><button type="button" class="btn btn-primary" data-action="backup-now">Hacer copia ahora</button><button type="button" class="btn btn-secondary" data-action="cloud-setup">☁ Activar sincronización</button><button type="button" class="btn btn-ghost" data-action="backup-snooze">Mañana</button></span></div>`;
}
function renderDashboard(){
  renderBackupReminder();updateMetrics();renderPendingReviews();renderWeeklySummary();renderClientsChart();
  const wrap=$('#recent-clients');
  if(!state.clients.length){wrap.innerHTML=`<div class="empty-state"><div class="empty-symbol">◎</div><h3>Empieza creando una ficha</h3><p>Cuando registres clientes, aquí verás qué necesita tu atención cada día.</p><button class="btn btn-primary" data-action="new-client">Crear primer cliente</button></div>`;return;}
  const all=state.clients.map(c=>({c,st:clientStatus(c)}));
  const rs=all.filter(r=>r.st.resend);const quick=rs.filter(r=>window.JRCloud?.hasLink?.(latestDiet(r.c).id)).length;
  const banner=rs.length?`<div class="resend-banner">📨 <strong>${rs.length} cliente(s)</strong> tienen el plan de antes de la versión 1.29: para que les salgan el botón ⇄ (cambiar alimento) y la cantidad en crudo, ${quick?`actualiza su enlace o reenvíaselo.`:'reenvíales el plan con «Reenviar plan».'}${quick?` <button type="button" class="mini-btn" data-action="resend-all">🔄 Actualizar ${quick} enlace(s) corto(s)</button>`:''}${rs.length>quick?`<br><small>${rs.length-quick} con enlace largo: hay que mandárselo de nuevo por WhatsApp (uno a uno).</small>`:''}</div>`:'';
  const rows=all.filter(r=>r.st.flags.length).sort((a,b)=>b.st.score-a.st.score).slice(0,6);
  if(!rows.length){wrap.innerHTML=banner+'<div class="attn-ok">✔ Todo al día: todos tus clientes tienen plan y pesaje reciente.</div>';return;}
  wrap.innerHTML=banner+rows.map(({c,st})=>`<article class="attn-row"><div class="avatar">${escapeHtml(initials(c.name))}</div><div class="attn-main"><strong>${escapeHtml(c.name)} ${complianceBadge(c)}</strong><div class="attn-flags">${st.flags.map(f=>`<span class="attn-flag ${f.k}">${escapeHtml(f.t)}</span>`).join('')}</div></div><button class="mini-btn" data-action="${st.flags[0].act}" data-id="${c.id}">${escapeHtml(st.flags[0].btn)}</button></article>`).join('');
}
/* 1.29.0 · Semáforo de cumplimiento (últimos 14 días): media de las comidas que marca el cliente como hechas y del
   «¿cuánto has seguido el plan?» de sus check-ins, restando las comidas fuera del plan a partir de la 3.ª. Orientativo:
   son datos que aporta el cliente. Verde ≥ 80 %, ámbar 60-79 %, rojo < 60 %. */
const CHECKIN_PCT={1:25,2:50,3:75,4:90,5:100};
function complianceOf(c,days=14){
  const since=new Date();since.setDate(since.getDate()-days+1);const from=since.toISOString().slice(0,10);
  const parts=[];const ad=adherencePct(c.adherence,days);if(ad)parts.push({v:ad.pct,w:2,src:`comidas marcadas ${ad.pct} %`});
  const ck=(c.weightHistory||[]).filter(h=>h.date>=from&&h.checkin&&CHECKIN_PCT[h.checkin.c]).map(h=>CHECKIN_PCT[h.checkin.c]);
  if(ck.length){const v=Math.round(ck.reduce((a,b)=>a+b,0)/ck.length);parts.push({v,w:1,src:`check-in ${v} %`});}
  const off=(c.offplan||[]).filter(x=>x.date>=from).length;
  if(!parts.length)return null;
  const base=parts.reduce((a,p)=>a+p.v*p.w,0)/parts.reduce((a,p)=>a+p.w,0);const pct=Math.max(0,Math.round(base-Math.min(20,Math.max(0,off-2)*5)));
  return {pct,level:pct>=80?'ok':pct>=60?'mid':'bad',detail:[...parts.map(p=>p.src),off?`${off} comida(s) fuera del plan`:''].filter(Boolean).join(' · ')};
}
const complianceBadge=c=>{const k=complianceOf(c);return k?`<span class="compl-badge ${k.level}" title="Cumplimiento (14 días): ${escapeHtml(k.detail)}">● ${k.pct} %</span>`:'';};
/* 1.23.0 · Estado de cada cliente: alimenta el Panel (qué mirar hoy) y los filtros de Clientes. */
function clientStatus(c){
  const flags=[];let score=0;const now=Date.now();
  const h=sortedHistory(c);const last=h.at(-1);const days=last?Math.floor((now-new Date(`${last.date}T12:00:00`).getTime())/86400000):null;
  const plans=state.diets.filter(d=>d.clientId===c.id).length;
  if(!plans){flags.push({k:'warn',t:'Sin plan',act:'plan-client',btn:'Crear dieta'});score+=3;}
  if(days===null){flags.push({k:'info',t:'Sin registros de peso',act:'track-client',btn:'Seguimiento'});score+=1;}
  else if(days>=14){flags.push({k:'warn',t:`Sin pesar hace ${days} días`,act:'track-client',btn:'Seguimiento'});score+=2+Math.min(days,60)/60;}
  const k=complianceOf(c);
  if(k&&k.level!=='ok'){flags.push({k:k.level==='bad'?'bad':'warn',t:`Cumplimiento ${k.pct} %`,act:'track-client',btn:'Seguimiento'});score+=k.level==='bad'?2.5:1;}
  // 1.30.0: la tendencia del peso pide ajustar kcal (misma regla que en Seguimiento: solo con datos suficientes y plan con 2+ semanas).
  const tr=plans?trendAnalysis(c):null;
  if(tr&&tr.status==='ok'&&tr.dir&&!tr.wait){flags.push({k:'warn',t:`Ajustar kcal: ${tr.dir>0?'subir':'bajar'} ≈ ${fmt(Math.abs(tr.delta))}`,act:'trend-apply',btn:'Ajustar plan'});score+=1.5;}
  const cel=celebrationOf(c);
  if(cel){flags.push({k:'info',t:cel.label,act:'congrats',btn:'Felicitar'});score+=cel.days===0?1.5:0.4;}
  const ld=plans?latestDiet(c):null;const resend=!!ld&&(Number(ld.sentV)||0)<PLAN_FEATURES;
  if(resend){const quick=!!window.JRCloud?.hasLink?.(ld.id);flags.push({k:'info',t:ld.sentAt?'Plan con versión anterior':'Plan sin reenviar',act:'resend-plan',btn:quick?'Actualizar enlace':'Reenviar plan'});score+=0.5;}
  const cut=!!c.phase;
  return {flags,score,plans,days,cut,resend,noplan:!plans,stale:days===null||days>=14,low:!!k&&k.level==='bad',compliance:k};
}
let clientFilter='all';
function renderClients(){
  const q=$('#client-search').value.trim().toLowerCase();
  const filt=clientFilter,sort=$('#client-sort')?.value||'name';
  let list=state.clients.filter(c=>c.name.toLowerCase().includes(q)).filter(c=>{const st=clientStatus(c);return filt==='all'||(filt==='noplan'&&st.noplan)||(filt==='stale'&&st.stale)||(filt==='cut'&&st.cut)||(filt==='low'&&st.low);});
  if(sort==='name')list=[...list].sort((a,b)=>a.name.localeCompare(b.name,'es'));
  else if(sort==='attention')list=[...list].sort((a,b)=>clientStatus(b).score-clientStatus(a).score);
  else list=[...list].reverse();
  document.querySelectorAll('#client-filters .chip-btn').forEach(b=>{const n=b.dataset.filter;const cnt=n==='all'?state.clients.length:state.clients.filter(c=>{const st=clientStatus(c);return n==='noplan'?st.noplan:n==='stale'?st.stale:n==='low'?st.low:st.cut;}).length;b.classList.toggle('active',n===filt);b.dataset.count=cnt;b.textContent=({all:'Todos',noplan:'Sin plan',stale:'Sin pesar +14 días',cut:'En corte',low:'Cumplimiento bajo'})[n]+` (${cnt})`;});
  $('#clients-table-body').innerHTML=list.map(c=>`<tr><td><div class="table-person"><div class="avatar">${escapeHtml(initials(c.name))}</div><div><strong>${escapeHtml(c.name)} ${complianceBadge(c)}</strong><small>${c.age} años · ${c.sex==='female'?'Mujer':'Hombre'}</small>${(()=>{const st=clientStatus(c);return st.flags.length?`<div class="attn-flags">${st.flags.map(f=>`<span class="attn-flag ${f.k}">${escapeHtml(f.t)}</span>`).join('')}</div>`:`<div class="attn-flags"><span class="attn-flag ok">${st.plans} plan(es) · al día</span></div>`;})()}</div></div></td><td><span class="goal-pill">${escapeHtml(goalLabel(c.goal))}</span>${sportOf(c)?`<div class="small-muted">${escapeHtml(sportOf(c).label)}</div>`:''}</td><td>${fmt1(c.weight)} kg</td><td>${fmt(c.height)} cm</td><td>${escapeHtml(ACTIVITY.find(a=>Number(a.value)===Number(c.activity))?.label.split(' · ')[0]||'—')}</td><td><div class="row-actions"><button class="row-action" data-action="edit-client" data-id="${c.id}">Editar</button><button class="row-action" data-action="track-client" data-id="${c.id}">Seguimiento</button><button class="row-action" data-action="plan-client" data-id="${c.id}">Dieta</button>${sportOf(c)?.weightClass?`<button class="row-action" data-action="cut-client" data-id="${c.id}">🥊 Corte</button>`:''}<button class="row-action danger" data-action="delete-client" data-id="${c.id}">Eliminar</button></div></td></tr>`).join('');
  $('#clients-empty').classList.toggle('hidden',state.clients.length!==0);
  $('.table-wrap', $('#view-clients')).classList.toggle('hidden',state.clients.length===0);
  $('#client-count').textContent=`${list.length} de ${state.clients.length} cliente(s)`;
  labelTable($('#clients-table-body'));
}
/* 1.20.0 · En el móvil las tablas se ven como tarjetas: cada celda lleva el nombre de su columna. */
function labelTable(tbody){const t=tbody?.closest('table');if(!t)return;const heads=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim());
  t.classList.add('card-table');tbody.querySelectorAll('tr').forEach(tr=>[...tr.children].forEach((td,i)=>{if(heads[i])td.setAttribute('data-label',heads[i].charAt(0)+heads[i].slice(1).toLowerCase());}));}
function renderFoods(){
  const q=$('#food-search').value.trim();const cat=$('#food-category-filter').value;const src=$('#food-source-filter')?.value||'all';
  const all=state.foods.filter(f=>textMatches(f.name,q)&&(cat==='all'||f.category===cat)&&(src==='all'||(src==='review'?!!f.review:foodSource(f)===src)));
  // Solo los primeros resultados (la base tiene ~900): el buscador encuentra el resto.
  const list=all.slice(0,foodLimit);
  $('#foods-table-body').innerHTML=list.map(f=>`<tr><td><strong>${escapeHtml(foodDisplayName(f))}</strong><div class="small-muted">Por 100 ${escapeHtml(f.unit||'g')} · <span class="source-pill ${foodSource(f)}">${escapeHtml(foodSourceLabel(f))}</span>${foodAllergens(f).length?` · <span class="allergen-pill" title="Alérgenos ${f.allergensEdited?'revisados':'detectados por el nombre (orientativo)'}">⚠ ${escapeHtml(allergenLabels(foodAllergens(f)).join(', '))}</span>`:''}${f.group?` · ${escapeHtml(f.group)}`:''}${f.review?` <span class="review-badge" title="${escapeHtml(f.review)}">Revisar</span>`:''}</div></td><td><span class="category-label">${categoryName(f.category)}</span></td><td>${fmt1(f.kcal)}</td><td>${fmt1(f.p)} g</td><td>${fmt1(f.c)} g</td><td>${fmt1(f.f)} g</td><td><div class="row-actions"><button type="button" class="row-action" data-action="edit-food" data-id="${escapeHtml(f.id)}">Editar</button>${isBaseFood(f.id)?'<span class="small-muted">Base</span>':`<button type="button" class="row-action danger" data-action="delete-food" data-id="${escapeHtml(f.id)}">Eliminar</button>`}</div></td></tr>`).join('');
  $('#food-count').textContent=`${all.length} de ${state.foods.length} alimento(s)`;labelTable($('#foods-table-body'));
  const more=$('#foods-more');if(more){more.classList.toggle('hidden',all.length<=list.length);more.textContent=`Mostrar más (${all.length-list.length} restantes)`;}
}
let foodLimit=50;
function refreshPlannerClientSelect(selectedId){
  const select=$('#planner-client');const current=selectedId||select.value;
  select.innerHTML='<option value="">Selecciona un cliente</option>'+state.clients.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  if(current&&getClient(current))select.value=current;
  updatePlannerSummary();
}
function updatePlannerSummary(){
  const client=getClient($('#planner-client').value);const box=$('#planner-client-summary');
  if(!client){box.classList.add('hidden');$('#energy-explanation').textContent='Selecciona un cliente para calcular sus necesidades estimadas.';$('#energy-results').innerHTML='<div class="energy-result"><span>Metabolismo basal</span><strong>—</strong></div><div class="energy-result"><span>Gasto estimado</span><strong>—</strong></div><div class="energy-result accent-result"><span>Objetivo calórico</span><strong>—</strong></div>';$('#macro-targets').innerHTML='<div><span>Proteínas</span><strong>—</strong></div><div><span>Hidratos</span><strong>—</strong></div><div><span>Grasas</span><strong>—</strong></div><div><span>Calorías</span><strong>—</strong></div>';return;}
  box.classList.remove('hidden');const ex=excludedNames(client);
  box.innerHTML=`<strong>${escapeHtml(client.name)}</strong> · ${client.age} años · ${fmt1(client.weight)} kg · ${fmt(client.height)} cm · ${escapeHtml(goalLabel(client.goal))}<div class="summary-exclusions">${clientAllergens(client).length?`<span class="excluded-badge">⚠ Alérgenos</span> ${escapeHtml(allergenLabels(clientAllergens(client)).join(', '))} · se excluyen los alimentos/recetas que los llevan<br>`:''}${clientDislikes(client).length?`<span class="excluded-badge dislike-badge">🙅 No le gusta</span> ${escapeHtml(clientDislikes(client).map(dislikeLabel).join(', '))}<br>`:''}${ex.length?`<span class="excluded-badge">Excluidos (${ex.length})</span> ${ex.map(escapeHtml).join(', ')}`:(clientAllergens(client).length||clientDislikes(client).length?'':'Sin alimentos excluidos ni alérgenos marcados en la ficha.')}</div>${savedDietsHtml(client)}`;
  if($('#diet-goal').dataset.manual!=='true'){$('#diet-goal').value=client.goal||'maintenance';$('#calorie-adjust').value=GOALS[client.goal]?.adjustment??0;$('#rest-adjust').value=(GOALS[client.goal]?.adjustment??0)-10;}
  calculateAndRender();
}
function savedDietsHtml(client){
  const diets=state.diets.filter(d=>d.clientId===client.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  if(!diets.length)return '';
  return `<div class="saved-diets"><span>Planes guardados:</span>${diets.map(d=>`<span class="saved-diet"><button type="button" class="mini-btn" data-action="open-diet" data-id="${escapeHtml(d.id)}">${escapeHtml(d.name)} · ${new Date(d.createdAt).toLocaleDateString('es-ES')}</button><button type="button" class="row-action danger" data-action="delete-diet" data-id="${escapeHtml(d.id)}" aria-label="Eliminar plan ${escapeHtml(d.name)}">×</button></span>`).join('')}</div>`;
}
function openDiet(id){
  const diet=state.diets.find(d=>d.id===id);if(!diet)return;
  currentDiet=diet;editingDietId=id;renderDietEditor();$('#diet-editor').scrollIntoView({behavior:'smooth',block:'start'});
}
function deleteDiet(id){
  const diet=state.diets.find(d=>d.id===id);if(!diet)return;
  if(!confirm(`¿Eliminar el plan «${diet.name}»? Los enlaces ya enviados al cliente seguirán mostrando la copia que recibió.`))return;
  markDeleted('diets',id);state.diets=state.diets.filter(d=>d.id!==id);if(currentDiet?.id===id){currentDiet=null;editingDietId=null;renderDietEditor();}
  saveState();updatePlannerSummary();toast('Plan eliminado.');
}
function plannerInputs(){
  return {adjust:$('#calorie-adjust').value,rest:$('#rest-adjust').value,protein:$('#protein-factor').value,fatValue:$('#fat-value').value,fatMode:$('#fat-mode').value,week:!!$('#opt-week')?.checked,train:[...document.querySelectorAll('.wk-train:checked')].map(x=>Number(x.value)),twoDays:$('#day-mode').value==='train-rest'||!!$('#opt-week')?.checked};
}
function plannerDays(client){
  const i=plannerInputs();
  const train=calculateTargets(client,i.adjust,i.protein,i.fatValue,i.fatMode);
  return i.twoDays?[{id:'train',label:DAY_LABELS.train,targets:train},{id:'rest',label:DAY_LABELS.rest,targets:calculateTargets(client,i.rest,i.protein,i.fatValue,i.fatMode)}]:[{id:'all',label:'',targets:train}];
}
function calculateAndRender(){
  const twoDays=$('#day-mode').value==='train-rest'||!!$('#opt-week')?.checked;
  $('#rest-adjust-field').classList.toggle('hidden',!twoDays);
  $('#fat-unit').textContent=$('#fat-mode').value==='pct'?'% de las kcal':'g por kg de peso';
  const client=getClient($('#planner-client').value);if(!client)return;
  const days=plannerDays(client);const t=days[0].targets;
  $('#energy-results').innerHTML=`<div class="energy-result"><span>Metabolismo basal · estimado</span><strong>${fmt(t.bmr)} kcal</strong></div><div class="energy-result"><span>Gasto total · estimado</span><strong>${fmt(t.tdee)} kcal</strong></div>${days.map(d=>`<div class="energy-result accent-result"><span>Objetivo${d.label?` · ${escapeHtml(d.label.replace('Día de ','').toLowerCase())}`:''}</span><strong>${fmt(d.targets.kcal)} kcal</strong></div>`).join('')}`;
  $('#energy-results').classList.toggle('cols-4',days.length>1);
  $('#macro-targets').innerHTML=days.map(d=>`${days.length>1?`<div class="macro-day-label">${escapeHtml(d.label)}</div>`:''}<div><span>Proteínas</span><strong>${fmt(d.targets.protein)} g</strong></div><div><span>Hidratos</span><strong>${fmt(d.targets.carbs)} g</strong></div><div><span>Grasas</span><strong>${fmt(d.targets.fat)} g <small>${fmt(d.targets.fatPct)} %</small></strong></div><div><span>Calorías</span><strong>${fmt(d.targets.kcal)} kcal</strong></div>`).join('');
  const fatText=t.fatMode==='pct'?`Grasa ${fmt1(t.fatValue)} % de las kcal`:`Grasa ${fmt1(t.fatValue)} g/kg`;
  const notes=[];
  if(days.some(d=>d.targets.carbs<0))notes.push('Aviso: con estas cifras los hidratos salen negativos; baja la grasa o la proteína, o sube las calorías.');
  else if(days.some(d=>d.targets.warning))notes.push('Aviso: los hidratos calculados son bajos; revisa la distribución y la disponibilidad energética.');
  if(t.fatPct>40)notes.push(`Grasa alta (${fmt(t.fatPct)} % de las kcal): úsala si responde a una pauta profesional y comprueba que los hidratos cubren el entrenamiento.`);
  if(!notes.length)notes.push('Revisa la estimación con la evolución real del cliente.');
  renderSportReco(client,days);
  $('#energy-explanation').textContent=`Mifflin-St Jeor · Factor de actividad ${client.activity} · Ajuste ${t.adjustment>0?'+':''}${t.adjustment} %${days.length>1?` (descanso ${days[1].targets.adjustment>0?'+':''}${days[1].targets.adjustment} %)`:''} · Proteína ${t.proteinFactor} g/kg · ${fatText}. ${notes.join(' ')}`;
  return days;
}

function renderSportReco(client,days){
  const box=$('#sport-reco');if(!box)return;
  const sp=sportOf(client),pr=profileOf(client);
  if(!G||!sp||!pr){box.innerHTML='';box.classList.add('hidden');return;}
  box.classList.remove('hidden');
  const vol=G.VOLUME[client.volume]||G.VOLUME.moderate;const w=Number(client.weight)||1;const t=days[0].targets;
  const chk=(v,[a,b])=>v<a-0.05?'low':v>b+0.05?'high':'ok';
  const row=(label,val,range,state)=>`<div class="reco-row ${state}"><span>${label}</span><strong>${val}</strong><small>Ref. ${range}</small><em>${state==='ok'?'✓ en rango':state==='low'?'▼ por debajo':'▲ por encima'}</em></div>`;
  box.innerHTML=`<div class="reco-head"><span>Recomendaciones para</span> <strong>${escapeHtml(sp.label)}</strong> · ${escapeHtml(vol.label)}</div>
  <div class="reco-grid">${row('Proteína',`${fmt1(t.protein/w)} g/kg`,`${fmt1(pr.protein[0])}-${fmt1(pr.protein[1])} g/kg`,chk(t.protein/w,pr.protein))}${days.map(d=>row(`Hidratos${days.length>1?` · ${escapeHtml(d.label.replace('Día de ',''))}`:''}`,`${fmt1(d.targets.carbs/w)} g/kg`,`${vol.carbs[0]}-${vol.carbs[1]} g/kg`,chk(d.targets.carbs/w,vol.carbs))).join('')}${row('Grasa',`${fmt(t.fatPct)} % kcal`,`${pr.fatPct[0]}-${pr.fatPct[1]} %`,chk(t.fatPct,pr.fatPct))}</div>
  <ul class="reco-tips">${pr.tips.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>
  <div class="structure-actions"><button type="button" class="mini-btn" data-action="apply-sport">Aplicar valores iniciales (proteína ${fmt1(pr.start.protein)} g/kg · grasa ${pr.start.fatPct} % kcal)</button>${sp.weightClass?`<button type="button" class="mini-btn" data-action="cut-client" data-id="${escapeHtml(client.id)}">🥊 Corte de peso</button>`:''}</div>
  <p class="small-muted">Rangos orientativos. Hidratos según volumen de entreno [${escapeHtml(G.SOURCES.ACSM16)}]; proteína y grasa según el perfil [${escapeHtml(G.SOURCES[pr.src]||'')}]. Quedar fuera de rango no es un error: en déficit los hidratos suelen salir por debajo. La decisión es tuya.</p>`;
}
function applySportDefaults(){
  const client=getClient($('#planner-client').value);const pr=profileOf(client);if(!pr)return;
  $('#protein-factor').value=pr.start.protein;$('#fat-mode').value='pct';$('#fat-value').value=pr.start.fatPct;$('#fat-value').step='1';
  calculateAndRender();toast('Valores iniciales aplicados. Revísalos y ajústalos a tu criterio.');
}

/* ----- Estructura de comidas del planificador ----- */
let plannerStructure=null;
function getStructure(){if(!plannerStructure)plannerStructure=(state.settings.mealStructure||presetStructure('5')).map(x=>({...x}));return plannerStructure;}
const structureSum = st => st.reduce((a,x)=>a+(Number(x.share)||0),0);
function renderStructureSum(){
  const sum=structureSum(getStructure());const ok=Math.abs(sum-100)<0.5;const el=$('#structure-sum');
  if(el){el.className=`structure-sum ${ok?'ok':'bad'}`;el.innerHTML=`Total: <strong>${fmt1(sum)} %</strong>${ok?' ✓':' · debe sumar 100 %'}`;}
  const st=getStructure();const sm=$('#structure-summary');
  if(sm)sm.innerHTML=`<strong>${st.length} comidas</strong>: ${st.map(x=>escapeHtml(x.name)).join(' · ')}${ok?'':' <span class="warn-text">· revisa los %</span>'}`;
  if(!ok&&$('#structure-fold'))$('#structure-fold').open=true;
}
function renderStructureEditor(){
  const st=getStructure();
  $('#meal-structure').innerHTML=`<div class="structure-head"><label class="field"><span>Plantilla rápida</span><select data-role="structure-preset" aria-label="Plantilla de comidas"><option value="">Elegir número de comidas…</option>${Object.keys(STRUCTURE_PRESETS).map(k=>`<option value="${k}">${k} comidas</option>`).join('')}</select></label><div id="structure-sum"></div></div>
  <div class="structure-table"><div class="structure-row structure-labels" aria-hidden="true"><span>Nombre</span><span>Tipo</span><span>% kcal</span><span>Hora</span><span></span></div>${st.map((x,i)=>`<div class="structure-row"><input aria-label="Nombre de la comida ${i+1}" data-role="st-name" data-i="${i}" value="${escapeHtml(x.name)}" maxlength="40"><select aria-label="Tipo de la comida ${i+1}" data-role="st-type" data-i="${i}">${Object.entries(MEAL_TYPES).map(([k,t])=>`<option value="${k}" ${k===x.type?'selected':''}>${t.label}</option>`).join('')}</select><input aria-label="Porcentaje de la comida ${i+1}" type="number" min="1" max="80" step="1" data-role="st-share" data-i="${i}" value="${escapeHtml(x.share)}"><input aria-label="Hora de la comida ${i+1}" type="time" data-role="st-time" data-i="${i}" value="${escapeHtml(x.time||'')}"><button type="button" class="row-action danger" data-action="st-remove" data-i="${i}" aria-label="Quitar ${escapeHtml(x.name)}" ${st.length<=1?'disabled':''}>×</button></div>`).join('')}</div>
  <div class="structure-actions"><button type="button" class="mini-btn" data-action="st-add" ${st.length>=8?'disabled':''}>＋ Añadir comida</button><button type="button" class="mini-btn" data-action="st-normalize">Ajustar a 100 %</button></div>
  <p class="small-muted">El pre y el post-entreno solo se incluyen en el día de entrenamiento: en el de descanso su porcentaje se reparte entre las demás comidas. El tipo decide qué alimentos propone el generador.</p>`;
  renderStructureSum();
}
function handleStructureInput(e){
  const el=e.target;const st=getStructure();const i=Number(el.dataset.i);const role=el.dataset.role;
  if(role==='structure-preset'){if(!el.value)return;plannerStructure=presetStructure(el.value);renderStructureEditor();return;}
  if(!st[i])return;
  if(role==='st-name')st[i].name=el.value.slice(0,40);
  if(role==='st-type'){st[i].type=el.value;}
  if(role==='st-share'){st[i].share=el.value===''?'':Number(el.value);}
  if(role==='st-time')st[i].time=el.value;
  renderStructureSum();
}
function handleStructureClick(btn){
  const st=getStructure();const i=Number(btn.dataset.i);
  if(btn.dataset.action==='st-add'&&st.length<8){st.push({name:`Comida ${st.length+1}`,type:'snack',share:10,time:''});}
  if(btn.dataset.action==='st-remove'&&st.length>1)st.splice(i,1);
  if(btn.dataset.action==='st-normalize'){
    const sum=structureSum(st);if(sum<=0)return;
    st.forEach(x=>{x.share=Math.max(1,Math.round((Number(x.share)||0)*100/sum));});
    const diff=100-structureSum(st);const big=st.reduce((b,x,k)=>Number(x.share)>Number(st[b].share)?k:b,0);st[big].share+=diff;
  }
  renderStructureEditor();
}

let lastFocus=null;
function openModal(title,html,options={}){
  if($('#modal-backdrop').classList.contains('hidden'))lastFocus=document.activeElement;
  $('#modal-backdrop .modal').classList.toggle('modal-wide',!!options.wide);
  $('#modal-title').textContent=title;$('#modal-content').innerHTML=html;$('#modal-backdrop').classList.remove('hidden');
  // En móvil y tablet no se pone el cursor en el primer campo: abriría el teclado y Safari ampliaría la pantalla.
  const touch=window.matchMedia&&matchMedia('(hover: none) and (pointer: coarse)').matches;
  ((touch?null:$('#modal-content input:not([type=hidden]), #modal-content select, #modal-content textarea'))||$('#modal-close')).focus({preventScroll:true});
}
function closeModal(){
  const backdrop=$('#modal-backdrop');if(backdrop.classList.contains('hidden'))return;
  backdrop.classList.add('hidden');
  if(lastFocus&&document.contains(lastFocus))lastFocus.focus();lastFocus=null;
}
function clientFormHtml(client={}){
  const isEdit=!!client.id;
  return `<form id="client-form"><div class="modal-form-grid">
    <label class="field full"><span>Nombre y apellidos *</span><input name="name" required maxlength="90" value="${escapeHtml(client.name||'')}" placeholder="Nombre del cliente"></label>
    <label class="field"><span>Sexo biológico para la ecuación *</span><select name="sex"><option value="male" ${client.sex!=='female'?'selected':''}>Hombre</option><option value="female" ${client.sex==='female'?'selected':''}>Mujer</option></select></label>
    <label class="field"><span>Edad (años) *</span><input name="age" type="number" required min="18" max="100" step="1" value="${client.age??''}"></label>
    <label class="field"><span>Peso actual (kg) *</span><input name="weight" type="number" required min="30" max="350" step="0.1" value="${client.weight??''}"></label>
    <label class="field"><span>Altura (cm) *</span><input name="height" type="number" required min="120" max="230" step="1" value="${client.height??''}"></label>
    <label class="field"><span>Actividad diaria *</span><select name="activity">${ACTIVITY.map(a=>`<option value="${a.value}" ${Number(client.activity||1.55)===a.value?'selected':''}>${a.label}</option>`).join('')}</select></label>
    <label class="field"><span>Objetivo *</span><select name="goal">${Object.entries(GOALS).map(([key,g])=>`<option value="${key}" ${(client.goal===key||(!client.goal&&key==='maintenance'))?'selected':''}>${g.label}</option>`).join('')}</select></label>
    <label class="field full"><span>Restricciones / alergias alimentarias relevantes</span><textarea name="restrictions" rows="2" placeholder="Registrar solo lo necesario para evitar alimentos inadecuados">${escapeHtml(client.restrictions||'')}</textarea></label>
    <fieldset class="field full exclusion-field allergen-field"><legend>Alérgenos (los 14 de declaración obligatoria en la UE)</legend>
      <p class="small-muted">Al marcar uno, el generador excluye <strong>todos</strong> los alimentos y recetas que lo llevan, también los que se añadan más adelante. La detección es orientativa (por el nombre del alimento y los ingredientes de las recetas): los platos preparados y productos de marca pueden llevar alérgenos que no aparecen en el nombre. Revisa siempre la etiqueta y el plan final.</p>
      <div class="allergen-grid">${Object.entries(ALLERGENS).map(([k,l])=>`<label class="allergen-chip"><input type="checkbox" name="allergens" value="${k}" ${clientAllergens(client).includes(k)?'checked':''}> ${escapeHtml(l)}</label>`).join('')}</div>
    </fieldset>
    <fieldset class="field full exclusion-field dislike-field"><legend>🙅 No le gusta (se evita por gusto)</legend>
      <p class="small-muted">Toca un grupo o escribe un alimento y pulsa «Añadir». El generador evita todos los alimentos y recetas que lo llevan en el nombre o en sus ingredientes (también las variantes de BEDCA y los que se añadan después). Si se añade uno a mano, el editor lo señala.</p>
      <div class="allergen-grid">${Object.entries(DISLIKE_GROUPS).map(([k,g])=>`<label class="allergen-chip dislike-chip"><input type="checkbox" name="dislikes" value="${k}" ${clientDislikes(client).includes(k)?'checked':''}> ${escapeHtml(g.label)}</label>`).join('')}</div>
      <div class="dislike-add"><input type="text" id="dislike-input" list="dislike-suggest" maxlength="40" autocomplete="off" placeholder="Ej.: brócoli, atún, champiñón, aguacate…" aria-label="Alimento que no le gusta"><button type="button" class="btn btn-secondary" id="dislike-add-btn">Añadir</button></div>
      <datalist id="dislike-suggest">${[...new Set(state.foods.filter(f=>String(f.id).startsWith('f-')).map(f=>f.name.split(/[ ,(]/)[0]))].sort((a,b)=>a.localeCompare(b,'es')).map(n=>`<option value="${escapeHtml(n)}">`).join('')}</datalist>
      <div class="dislike-chips" id="dislike-chips">${clientDislikes(client).filter(t=>!DISLIKE_GROUPS[t]).map(dislikeChipHtml).join('')}</div>
    </fieldset>
    <details class="fold full exclusion-fold"${manualExcluded(client).length?' open':''}><summary>Excluir alimentos concretos uno a uno (intolerancias, etc.)${manualExcluded(client).length?` · ${manualExcluded(client).length} marcado(s)`:''}</summary>
    <fieldset class="field full exclusion-field"><legend>Alimentos excluidos uno a uno</legend>
      <p class="small-muted">El generador no usará los alimentos marcados y el editor los señalará si se añaden a mano. Los que ya quedan fuera por un alérgeno o por «No le gusta» salen marcados y en gris. Los alimentos de marca o compuestos pueden contener alérgenos que no aparecen en el nombre: revisa siempre la etiqueta.</p>
      <div class="exclusion-tools"><input type="search" id="exclusion-search" placeholder="Buscar alimento: leche, nuez, trigo, gamba…" aria-label="Buscar alimento para excluir" autocomplete="off"><label class="checkbox-line"><input type="checkbox" id="exclusion-only-checked"> Ver solo marcados</label><span class="small-muted" id="exclusion-count"></span></div>
      <div class="exclusion-list">${exclusionChecklistHtml(new Set(manualExcluded(client)),client)}</div>
    </fieldset></details>
    <label class="field"><span>Cambiar el plan cada…</span><select name="planEvery"><option value="0">No avisar</option>${[1,2,3,4,6,8,10].map(n=>`<option value="${n}" ${Number(client.planEvery)===n?'selected':''}>${n} semana${n>1?'s':''}</option>`).join('')}</select></label>
    <label class="field"><span>Tipo de alimentación</span><select name="dietPattern">${Object.entries(DIET_PATTERNS).map(([k,v])=>`<option value="${k}" ${(client.dietPattern||'omni')===k?'selected':''}>${v}</option>`).join('')}</select><small class="small-muted">El generador, los cambios de alimento y las copias de plan lo respetan. En dieta vegana hay que suplementar vitamina B12 (Academy of Nutrition and Dietetics, 2016).</small></label>
    <label class="field"><span>Fecha de nacimiento (opcional)</span><input name="birthDate" type="date" max="${todayISO()}" value="${escapeHtml(client.birthDate||'')}"><small class="small-muted">Si la pones, la edad se actualiza sola y te aviso de su cumpleaños.</small></label>
    <label class="field"><span>WhatsApp del cliente (opcional)</span><input name="phone" type="tel" inputmode="tel" maxlength="20" placeholder="Con prefijo, p. ej. 34600111222" value="${escapeHtml(client.phone||'')}"></label>
    <details class="fold full"${client.sport||client.training||client.preferences||client.notes?' open':''}><summary>Más datos: deporte, entrenamiento, preferencias y notas</summary><div class="modal-form-grid">
    <label class="field"><span>Deporte</span><select name="sport"><option value="">Sin especificar</option>${G?G.SPORT_GROUPS.map(g=>`<optgroup label="${escapeHtml(g.label)}">${g.sports.map(([id,l])=>`<option value="${id}" ${client.sport===id?'selected':''}>${escapeHtml(l)}</option>`).join('')}</optgroup>`).join(''):''}</select></label>
    <label class="field"><span>Volumen de entrenamiento</span><select name="volume">${G?Object.entries(G.VOLUME).map(([k,v])=>`<option value="${k}" ${(client.volume||'moderate')===k?'selected':''}>${escapeHtml(v.label)}</option>`).join(''):''}</select></label>
    <label class="field full"><span>Entrenamiento y horarios</span><textarea name="training" rows="2" placeholder="Ej. Fuerza 4 días, boxeo 2 días; entrena a las 18:00">${escapeHtml(client.training||'')}</textarea></label>
    <label class="field full"><span>Preferencias y observaciones no clínicas</span><textarea name="preferences" rows="3" placeholder="Horarios, hábitos, cómo prefiere cocinar… (lo que no le gusta, mejor en «🙅 No le gusta»: así el generador lo evita)">${escapeHtml(client.preferences||'')}</textarea></label>
    <label class="field full"><span>Notas del entrenador</span><textarea name="notes" rows="2">${escapeHtml(client.notes||'')}</textarea></label>
    </div></details>
  </div><div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button class="btn btn-primary" type="submit">${isEdit?'Guardar cambios':'Crear ficha'}</button></div></form>`;
}
function exclusionChecklistHtml(excluded,client){
  return ['protein','carb','fat','fruitveg','other'].map(cat=>{
    const foods=state.foods.filter(f=>(f.category||'other')===cat);if(!foods.length)return '';
    return `<div class="exclusion-group"><div class="exclusion-group-title">${categoryName(cat)}</div>${foods.map(f=>{
      const why=client?(allergenHit(client,f).length?'alérgeno':(dislikeHit(client,f).length?'no le gusta':'')):'';
      return `<label class="exclusion-item${why?' auto':''}"><input type="checkbox" name="excludedFoods" value="${escapeHtml(f.id)}" ${excluded.has(f.id)||why?'checked':''} ${why?'disabled':''}> ${escapeHtml(f.name)}${f.source==='BEDCA'?' <small>BEDCA</small>':''}${why?` <em>${why}</em>`:''}</label>`;}).join('')}</div>`;
  }).join('');
}
function dislikeChipHtml(term){const n=dislikeCount(term);return `<span class="dislike-term"><input type="hidden" name="dislikes" value="${escapeHtml(term)}">${escapeHtml(term)} <small>${n?`${n} alimento${n===1?'':'s'}`:'ninguno en la base'}</small><button type="button" class="dislike-remove" aria-label="Quitar ${escapeHtml(term)}">×</button></span>`;}
function bindDislikes(){
  const input=$('#dislike-input');if(!input)return;const box=$('#dislike-chips');
  const add=()=>{const term=input.value.trim().replace(/\s+/g,' ').slice(0,40);if(!term)return;
    if([...box.querySelectorAll('input[name=dislikes]')].some(i=>sameTerm(i.value,term))){input.value='';toast(`«${term}» ya está en la lista.`);return;}
    box.insertAdjacentHTML('beforeend',dislikeChipHtml(term));input.value='';input.focus();
    if(!dislikeCount(term))toast(`«${term}» no coincide con ningún alimento de la base: revisa cómo está escrito.`);};
  $('#dislike-add-btn').addEventListener('click',add);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add();}});
  box.addEventListener('click',e=>{const b=e.target.closest('.dislike-remove');if(b)b.closest('.dislike-term').remove();});
}
function bindExclusionSearch(){
  const input=$('#exclusion-search');if(!input)return;
  const items=$$('.exclusion-item');const count=$('#exclusion-count');
  const updateCount=()=>{count.textContent=`${items.filter(i=>i.querySelector('input').checked).length} marcado(s)`;};
  const filter=()=>{
    const q=input.value.trim();const onlyChecked=$('#exclusion-only-checked').checked;
    items.forEach(item=>{item.hidden=!(textMatches(item.textContent,q)&&(!onlyChecked||item.querySelector('input').checked));});
    $$('.exclusion-group').forEach(g=>{g.querySelector('.exclusion-group-title').hidden=!g.querySelector('.exclusion-item:not([hidden])');});
  };
  input.addEventListener('input',filter);$('#exclusion-only-checked').addEventListener('change',filter);
  $('.exclusion-list').addEventListener('change',updateCount);updateCount();
}
function openClientModal(id){const client=id?getClient(id):null;openModal(client?'Editar cliente':'Nuevo cliente',clientFormHtml(client||{}));bindExclusionSearch();bindDislikes();$('#client-form').addEventListener('submit',event=>{
  event.preventDefault();const form=new FormData(event.currentTarget);const data=Object.fromEntries(form.entries());
  const obj={id:client?.id||uid(),name:data.name.trim(),sex:data.sex,age:Number(data.age),weight:Number(data.weight),height:Number(data.height),activity:Number(data.activity),goal:data.goal,sport:data.sport||'',volume:data.volume||'moderate',cut:client?.cut,training:data.training.trim(),preferences:data.preferences.trim(),restrictions:data.restrictions.trim(),excludedFoods:form.getAll('excludedFoods'),allergens:form.getAll('allergens').filter(k=>ALLERGENS[k]),dislikes:form.getAll('dislikes').map(t=>String(t).trim().slice(0,40)).filter(t=>t&&(t[0]!=='@'||DISLIKE_GROUPS[t])).filter((t,i,a)=>a.findIndex(u=>u===t||(t[0]!=='@'&&u[0]!=='@'&&sameTerm(u,t)))===i).slice(0,60),notes:data.notes.trim(),phone:String(data.phone||'').replace(/\D/g,'').slice(0,15),planEvery:[1,2,3,4,6,8,10].includes(Number(data.planEvery))?Number(data.planEvery):0,weightHistory:[...(client?.weightHistory||[])],shareToken:client?.shareToken,updatedAt:new Date().toISOString()};
  obj.dietPattern=DIET_PATTERNS[data.dietPattern]?data.dietPattern:'omni';
  obj.birthDate=/^\d{4}-\d{2}-\d{2}$/.test(String(data.birthDate||''))&&data.birthDate<=todayISO()?data.birthDate:'';
  if(obj.birthDate){const a=ageFrom(obj.birthDate);if(a>=10&&a<=100)obj.age=a;}
  if(!obj.name||!Number.isFinite(obj.weight)||!Number.isFinite(obj.height)){toast('Revisa los campos obligatorios.');return;}
  // Lo que ya excluye un alérgeno no se guarda como exclusión manual (si luego se desmarca el alérgeno, vuelve a estar disponible).
  obj.excludedFoods=[...new Set(obj.excludedFoods)].filter(id=>{const f=foodById(id);return f&&!allergenHit(obj,f).length;});
  if(client){if(Number(client.weight)!==obj.weight){obj.weightHistory.push({id:uid(),date:todayISO(),weight:obj.weight,measures:{},note:'Actualización desde la ficha',source:'entrenador'});}state.clients=state.clients.map(c=>c.id===client.id?{...client,...obj}:c);state.diets.forEach(d=>{if(d.clientId===obj.id)d.clientName=obj.name;});toast('Ficha actualizada.');}
  else{obj.createdAt=new Date().toISOString();obj.weightHistory=[{id:uid(),date:todayISO(),weight:obj.weight,measures:{},note:'Peso inicial',source:'entrenador'}];state.clients.push(obj);toast('Cliente creado.');}
  saveState();closeModal();renderClients();renderDashboard();refreshPlannerClientSelect(obj.id);
});}
function checkinText(q){
  if(!q)return '—';const pct={1:'≤25 %',2:'50 %',3:'75 %',4:'90 %',5:'100 %'};
  return [q.e?`⚡${q.e}`:'',q.h?`🍽${q.h}`:'',q.s?`😴${q.s}`:'',q.c?`✅${pct[q.c]}`:''].filter(Boolean).join(' ')||'—';
}
function entryMeasures(e){return e&&e.measures&&typeof e.measures==='object'?e.measures:{};}
function sortedHistory(client){return [...(client.weightHistory||[])].sort((a,b)=>`${a.date}T${a.time||'00:00'}`.localeCompare(`${b.date}T${b.time||'00:00'}`));}
function syncClientWeight(client){const w=sortedHistory(client).filter(h=>typeof h.weight==='number');if(w.length)client.weight=w.at(-1).weight;}
function metricSummary(history,getter){const vals=history.map(getter).filter(v=>typeof v==='number');return vals.length?{first:vals[0],last:vals.at(-1),change:vals.at(-1)-vals[0],n:vals.length}:null;}
function openTrackingModal(id){
  const client=getClient(id);if(!client)return;
  if(!Array.isArray(client.weightHistory))client.weightHistory=[];
  const history=sortedHistory(client);
  const keys=Object.keys(MEASURES).filter(k=>state.settings.measures.includes(k)||history.some(h=>typeof entryMeasures(h)[k]==='number'));
  const sign=n=>`${n>0?'+':''}${fmt1(n)}`;
  const summaries=[['Peso','kg',metricSummary(history,h=>h.weight)],...keys.map(k=>[MEASURES[k],'cm',metricSummary(history,h=>entryMeasures(h)[k])])].filter(x=>x[2]);
  const fromClient=history.filter(h=>h.source==='cliente').length;
  const html=`${summaries.length?`<div class="tracking-summary">${summaries.map(([label,unit,m])=>`<div><span>${escapeHtml(label)}</span><strong>${fmt1(m.last)} ${unit}</strong><small>${m.n>1?`${sign(m.change)} ${unit} desde ${fmt1(m.first)}`:'Un solo registro'}</small></div>`).join('')}</div>`:''}
    ${phaseHtml(client)}
    ${trendHtml(client)}
    ${(()=>{const k=complianceOf(client);const ad=adherencePct(client.adherence,7);const sw=(client.swaps||[]).slice(-8).reverse();
      return `<div class="compliance-box"><div><strong>Cumplimiento (14 días)</strong> ${k?`${complianceBadge(client)} <span class="small-muted">${escapeHtml(k.detail)}</span>`:'<span class="small-muted">Sin datos todavía: llegan con los check-ins y las comidas que marca el cliente.</span>'}</div>
        ${ad?`<div class="small-muted">Comidas marcadas como hechas, últimos 7 días: ${ad.pct} % (${ad.days} día(s) con marcas).</div>`:''}
        ${(()=>{const h=challengeHistory(client).slice(-4).reverse();return h.length?`<div class="small-muted">🎯 Retos semanales (${h.filter(r=>r.won).length} de ${h.length} superados): ${h.map(r=>`semana del ${formatDate(r.week)}: ${escapeHtml(r.title)} ${r.done}/${r.goal}${r.won?' 🏆':''}`).join(' · ')}</div>`:'';})()}
        ${sw.length?`<details><summary>🔄 Cambios de alimento que ha hecho el cliente (${(client.swaps||[]).length})</summary><ul class="small-muted">${sw.map(x=>`<li>${formatDate(x.date)}: ${escapeHtml(x.from)} (${fmt(x.fq)} ${x.u}) → ${escapeHtml(x.to)} (${fmt(x.tq)} ${x.u})</li>`).join('')}</ul></details>`:''}
        <div class="row-actions"><button type="button" class="btn btn-secondary" data-action="monthly-report" data-id="${escapeHtml(client.id)}">📄 Informe mensual (PDF)</button></div></div>`;})()}
    <div class="progress-panel" id="tracking-progress"></div>
    <details class="guide-box charts-box" open><summary>📊 Más gráficas: tendencia, ritmo, perímetros, check-in…</summary><div id="tracking-insights" class="pc-grid-cards"></div></details>
    ${(client.offplan||[]).length?`<details class="guide-box"><summary>🍔 Comidas fuera del plan registradas por el cliente (${client.offplan.length})</summary><div class="tracking-table-wrap"><table class="data-table"><thead><tr><th>FECHA</th><th>EN LUGAR DE</th><th>LO QUE COMIÓ</th><th>KCAL APROX.</th><th>EXCESO</th><th>COMPENSADO</th></tr></thead><tbody>${[...client.offplan].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<tr><td>${formatDate(x.date)}</td><td>${escapeHtml(x.meal||'Extra')}</td><td>${escapeHtml(x.foods||'—')}</td><td>${x.kcal!=null?fmt(x.kcal):'—'}</td><td>${x.excess!=null?`${x.excess>0?'+':''}${fmt(x.excess)}`:'—'}</td><td>${x.adjusted?`−${fmt(x.adjusted)} kcal`:'—'}</td></tr>`).join('')}</tbody></table></div><p class="small-muted">Estimaciones del propio cliente. Si se repite a menudo, revisa el plan con él: quizá necesita más flexibilidad o comidas libres pautadas.</p></details>`:''}
    <details class="guide-box"><summary>📷 Fotos de progreso</summary><div id="tracking-photos" class="photos-box"></div></details>
    <details class="guide-box"><summary>Guía de medición (la misma que ve el cliente)</summary><div id="tracking-guide" class="guide"></div></details>
    <p class="small-muted">${history.length} registro(s) · ${fromClient} enviado(s) por el cliente. Para añadir lo que te envíe, usa <strong>Importar registro</strong> en la barra superior.</p>
    <div class="tracking-table-wrap"><table class="data-table"><thead><tr><th>FECHA</th><th>PESO</th>${keys.map(k=>`<th>${escapeHtml(MEASURES[k].toUpperCase())} (CM)</th>`).join('')}<th>CHECK-IN</th><th>ORIGEN</th><th>NOTA</th><th></th></tr></thead><tbody>${history.slice().reverse().map(h=>{const m=entryMeasures(h);return `<tr><td>${formatDate(h.date)}</td><td>${typeof h.weight==='number'?`${fmt1(h.weight)} kg`:'—'}</td>${keys.map(k=>`<td>${typeof m[k]==='number'?fmt1(m[k]):'—'}</td>`).join('')}<td>${checkinText(h.checkin)}</td><td><span class="origin-pill ${h.source==='cliente'?'client':''}">${h.source==='cliente'?'Cliente':'Entrenador'}</span></td><td>${escapeHtml(h.note||'—')}</td><td><button type="button" class="row-action danger" data-action="delete-weight" data-client="${escapeHtml(client.id)}" data-weight="${escapeHtml(h.id)}">Eliminar</button></td></tr>`;}).join('')||`<tr><td colspan="${keys.length+6}">Todavía no hay registros.</td></tr>`}</tbody></table></div>
    <form id="weight-form" class="tracking-form"><div class="modal-form-grid tracking-grid"><label class="field"><span>Fecha</span><input name="date" type="date" required value="${todayISO()}"></label><label class="field"><span>Peso (kg)</span><input name="weight" type="number" min="30" max="350" step="0.1" inputmode="decimal" value="${client.weight??''}"></label>${keys.map(k=>`<label class="field"><span>${escapeHtml(MEASURES[k])} (cm)</span><input name="m_${k}" type="number" min="20" max="250" step="0.1" inputmode="decimal"></label>`).join('')}<label class="field full"><span>Observación (opcional)</span><input name="note" maxlength="120" placeholder="Ej. Medición en ayunas, misma báscula…"></label></div>
    <p class="small-muted">Perímetros en centímetros, medidos con cinta y siempre en el mismo punto. Son mediciones caseras: interprétalas como tendencia, no como valores exactos.</p>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button><button class="btn btn-primary" type="submit">Añadir registro</button></div></form>`;
  openModal(`Seguimiento · ${client.name}`,html,{wide:true});
  if(window.JRPhotos)JRPhotos.mount($('#tracking-photos'),{owner:`client:${client.id}`,toast,shareTitle:`Progreso · ${client.name}`,note:'Fotos guardadas solo en este equipo (no van en la copia de seguridad JSON). Son datos personales sensibles: pide consentimiento al cliente y borra las que no necesites.'});
  if(window.JRProgress){JRProgress.renderProgress($('#tracking-progress'),client.weightHistory,{emptyClass:'small-muted',refLines:[...(Number(client.cut?.category)>0?[{v:Number(client.cut.category),label:`${fmt1(client.cut.category)} kg`}]:[]),...(client.phase&&Number(client.phase.target)>0?[{v:Number(client.phase.target),label:`Objetivo ${fmt1(client.phase.target)} kg`}]:[])]});JRProgress.renderGuide($('#tracking-guide'),state.settings.measures);renderClientInsights(client,$('#tracking-insights'));}
  $('#weight-form').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.currentTarget);
    const wRaw=String(fd.get('weight')||'').trim();const weight=wRaw===''?null:Number(wRaw);
    if(weight!==null&&(!Number.isFinite(weight)||weight<30||weight>350)){toast('Comprueba el peso introducido (30-350 kg).');return;}
    const measures={};
    for(const k of keys){const raw=String(fd.get(`m_${k}`)||'').trim();if(raw==='')continue;const v=Number(raw);if(!Number.isFinite(v)||v<20||v>250){toast(`Comprueba el perímetro de ${MEASURES[k].toLowerCase()} (20-250 cm).`);return;}measures[k]=v;}
    if(weight===null&&!Object.keys(measures).length){toast('Introduce al menos el peso o un perímetro.');return;}
    client.weightHistory.push({id:uid(),date:fd.get('date'),weight,measures,note:String(fd.get('note')||'').trim(),source:'entrenador'});
    syncClientWeight(client);client.updatedAt=new Date().toISOString();saveState();openTrackingModal(id);renderClients();renderDashboard();toast('Registro añadido.');
  });
}
function deleteWeightEntry(clientId,weightId){const client=getClient(clientId);if(!client)return;markDeleted('weights',weightId);client.weightHistory=(client.weightHistory||[]).filter(w=>w.id!==weightId);syncClientWeight(client);saveState();openTrackingModal(clientId);renderClients();renderDashboard();toast('Registro eliminado.');}

function deleteClient(id){const client=getClient(id);if(!client)return;if(!confirm(`¿Eliminar la ficha de ${client.name} y sus dietas guardadas? Esta acción no se puede deshacer.`))return;markDeleted('clients',id);state.diets.filter(d=>d.clientId===id).forEach(d=>markDeleted('diets',d.id));state.clients=state.clients.filter(c=>c.id!==id);state.diets=state.diets.filter(d=>d.clientId!==id);saveState();renderClients();renderDashboard();refreshPlannerClientSelect();toast('Cliente eliminado.');}

function openFoodModal(id){
  if(id&&foodById(id)?.recipe)return openRecipeModal(id);
  const food=id?foodById(id):null;
  const sourceInfo=food?`<div class="${food.review?'diet-alert danger':'allergy-warning'} full">Fuente: <strong>${escapeHtml(foodSourceLabel(food))}</strong>${food.source==='BEDCA'?` · código ${escapeHtml(food.sourceId)} · ${escapeHtml(food.group||'')}${food.edible!=null?` · porción comestible ${fmt(food.edible*100)} %`:''}. Valores por 100 g de porción comestible.`:''}${food.review?`<br><strong>Revisar:</strong> ${escapeHtml(food.review)}`:''}${food.source==='BEDCA'?'<br>Si cambias los valores, el alimento quedará marcado como «BEDCA · editado».':''}</div>`:'';
  const html=`<form id="food-form"><div class="modal-form-grid">${sourceInfo}
    <label class="field"><span>Nombre del alimento *</span><input name="name" required maxlength="80" value="${escapeHtml(food?.name||'')}"></label>
    <label class="field"><span>Marca / etiqueta (opcional)</span><input name="brand" maxlength="60" value="${escapeHtml(food?.brand||'')}" placeholder="Ej. la marca del envase"></label>
    ${food?.source==='BEDCA'?'':'<p class="small-muted full">Si es un producto de marca, copia los valores «por 100 g» o «por 100 ml» de su etiqueta nutricional.</p>'}
    <label class="field"><span>Categoría</span><select name="category">${[['protein','Proteínas'],['carb','Hidratos'],['fat','Grasas'],['fruitveg','Frutas y verduras'],['other','Otros']].map(([v,l])=>`<option value="${v}" ${food?.category===v?'selected':''}>${l}</option>`).join('')}</select></label>
    <label class="field"><span>Unidad de referencia</span><select name="unit"><option value="g" ${food?.unit!=='ml'?'selected':''}>100 g</option><option value="ml" ${food?.unit==='ml'?'selected':''}>100 ml</option></select></label>
    ${(()=>{const ps=portionSpec(food)||['','',''];return `<fieldset class="field full exclusion-field"><legend>Medida casera (opcional)</legend><div class="portion-grid"><input name="pu" maxlength="40" placeholder="Singular (p. ej. tortita)" value="${escapeHtml(ps[0])}" aria-label="Medida casera en singular"><input name="pus" maxlength="40" placeholder="Plural (p. ej. tortitas)" value="${escapeHtml(ps[1])}" aria-label="Medida casera en plural"><input name="pg" type="number" min="0" max="2000" step="0.1" placeholder="g o ml por unidad" value="${escapeHtml(ps[2])}" aria-label="Gramos o mililitros por unidad"><label class="checkbox-line"><input type="checkbox" name="pw" ${Number(ps[3])?'checked':''}> Solo unidades enteras</label></div><p class="small-muted">Para mostrar «6 tortitas» o «≈ ½ plátano mediano» junto a los gramos. Es orientativa: el peso real depende de la marca y el tamaño. Déjala vacía si no aplica.</p></fieldset>`;})()}
    <label class="field"><span>Kcal *</span><input name="kcal" type="number" min="0" max="1000" step="0.1" required value="${food?.kcal??''}"></label>
    <label class="field"><span>Proteína (g) *</span><input name="p" type="number" min="0" max="100" step="0.1" required value="${food?.p??''}"></label>
    <label class="field"><span>Hidratos (g) *</span><input name="c" type="number" min="0" max="100" step="0.1" required value="${food?.c??''}"></label>
    <label class="field"><span>Grasas (g) *</span><input name="f" type="number" min="0" max="100" step="0.1" required value="${food?.f??''}"></label>
    <label class="field"><span>Cocinado: 100 g en crudo pesan… (g)</span><input name="yld" type="number" min="20" max="600" step="1" inputmode="numeric" value="${food?.yieldPer100??''}" title="${escapeHtml(food?.yieldSrc||'')}" placeholder="Solo si tienes el dato">${food?.yieldSrc?`<small class="small-muted">${/^aproximado/.test(food.yieldSrc)?'Dato ':'Estimado con '}${escapeHtml(food.yieldSrc.replace(/^CIQUAL 2020: /,'CIQUAL 2020 (ANSES): '))}. Cámbialo si tu fuente o tu forma de cocinar dan otra cifra.</small>`:''}</label>
    <label class="field"><span>Precio aproximado (€ por ${food?.unit==='ml'?'litro':'kg'}, tal como se compra)</span><input name="price" type="number" min="0" max="500" step="0.01" inputmode="decimal" value="${food?.price??''}" placeholder="Para el coste de la lista"></label>
    <p class="small-muted full">El rendimiento sirve para que la lista de la compra diga cuánto comprar en crudo de los alimentos que el plan pesa cocinados. Pon la cifra de tu fuente (envase o tabla oficial); la app no la inventa. El precio solo lo ves tú.</p>
    <label class="field full"><span>Uso sugerido</span><div class="checkbox-line">${['breakfast','snack','lunch','dinner'].map(t=>`<label><input type="checkbox" name="tags" value="${t}" ${(food?.tags||[]).includes(t)?'checked':''}> ${{breakfast:'Desayuno',snack:'Tentempié',lunch:'Comida',dinner:'Cena'}[t]}</label>`).join(' ')}</div></label>
  <fieldset class="field full exclusion-field allergen-field"><legend>Alérgenos ${food?.allergensEdited?'(revisados por ti)':'(detectados por el nombre: compruébalos)'}</legend><div class="allergen-grid">${Object.entries(ALLERGENS).map(([k,l])=>`<label class="allergen-chip"><input type="checkbox" name="allergens" value="${k}" ${foodAllergens(food||{name:''}).includes(k)?'checked':''}> ${escapeHtml(l)}</label>`).join('')}</div><p class="small-muted">Si es de marca, márcalos según la etiqueta (incluido «puede contener trazas» si el cliente es muy sensible).</p></fieldset>
  </div><div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="submit" class="btn btn-primary">${food?'Guardar alimento':'Añadir alimento'}</button></div></form>`;
  openModal(food?'Editar alimento':'Añadir alimento',html);
  $('#food-form').addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const data=Object.fromEntries(fd.entries());const tags=fd.getAll('tags');const obj={...(food||{}),id:food?.id||uid(),name:data.name.trim(),brand:String(data.brand||'').trim().slice(0,60),category:data.category,unit:data.unit,kcal:Number(data.kcal),p:Number(data.p),c:Number(data.c),f:Number(data.f),tags};
    if((food?.source==='BEDCA'||isBaseFood(food?.id))&&['kcal','p','c','f','unit'].some(k=>String(food[k])!==String(obj[k])))obj.edited=true;
    {const al=fd.getAll('allergens').filter(k=>ALLERGENS[k]);const auto=detectAllergens(`${obj.name} ${obj.brand||''}`);
     if(food?.allergensEdited||al.length!==auto.length||al.some(k=>!auto.includes(k))){obj.allergens=al;obj.allergensEdited=true;}else{delete obj.allergens;delete obj.allergensEdited;}}
    {const y=Number(data.yld);if(data.yld!==''&&y>=20&&y<=600)obj.yieldPer100=Math.round(y);else delete obj.yieldPer100;if(obj.yieldPer100!==food?.yieldPer100)delete obj.yieldSrc;
     const pr=Number(String(data.price||'').replace(',','.'));if(data.price!==''&&pr>0&&pr<=500)obj.price=Math.round(pr*100)/100;else delete obj.price;}
    const pg=Number(data.pg);const pu=String(data.pu||'').trim().slice(0,40);
    if(pu&&pg>0)obj.portion=[pu,String(data.pus||'').trim().slice(0,40)||pu,pg,data.pw?1:0];else{delete obj.portion;if(!pu&&!(pg>0)&&(window.JR_PORTIONS||{})[obj.name])obj.portion=['','',0,0];}if(!obj.name||[obj.kcal,obj.p,obj.c,obj.f].some(n=>!Number.isFinite(n)||n<0)){toast('Comprueba los valores nutricionales.');return;}if(food)state.foods=state.foods.map(f=>f.id===food.id?obj:f);else state.foods.push(obj);saveState();closeModal();renderFoods();if(currentDiet)renderDietEditor();toast('Alimento guardado.');});
}
/* ----- Recetas propias: alimento compuesto con valores por 100 g calculados ----- */
function recipeTotals(items){
  let weight=0;
  const t=items.reduce((a,it)=>{const f=foodById(it.foodId);if(!f)return a;const m=macroOf(f,it.grams);a.kcal+=m.kcal;a.p+=m.p;a.c+=m.c;a.f+=m.f;weight+=Number(it.grams)||0;return a;},{kcal:0,p:0,c:0,f:0});
  return {...t,rawWeight:weight};
}
function openRecipeModal(id){
  const food=id?foodById(id):null;const r=food?.recipe||{items:[],finalWeight:null,portions:null,notes:''};
  let rows=(r.items||[]).map(it=>({...it}));if(!rows.length)rows=[{foodId:'',grams:100,text:''}];
  buildFoodLabels();
  const cats=[['other','Otros'],['protein','Proteínas'],['carb','Hidratos'],['fat','Grasas'],['fruitveg','Frutas y verduras']];
  const html=`<form id="recipe-form"><div class="modal-form-grid">
    <label class="field"><span>Nombre de la receta *</span><input name="name" required maxlength="80" value="${escapeHtml(food?.name||'')}" placeholder="Ej. Tortitas de avena y claras"></label>
    <label class="field"><span>Categoría</span><select name="category">${cats.map(([v,l])=>`<option value="${v}" ${(food?.category||'other')===v?'selected':''}>${l}</option>`).join('')}</select></label>
    <div class="field full"><span>Ingredientes (pesados en crudo, como los usas)</span><div id="recipe-rows" class="recipe-rows"></div><div class="structure-actions"><button type="button" class="mini-btn" id="recipe-add-row">＋ Añadir ingrediente</button></div></div>
    <label class="field"><span>Peso final cocinado en g (opcional)</span><input name="finalWeight" type="number" min="1" max="20000" step="1" value="${r.finalWeight??''}" placeholder="Vacío = suma de ingredientes"></label>
    <label class="field"><span>Raciones (opcional)</span><input name="portions" type="number" min="1" max="50" step="1" value="${r.portions??''}"></label>
    <div class="field full"><span>Resultado estimado</span><div id="recipe-result" class="recipe-result" aria-live="polite"></div></div>
    <label class="field full"><span>Preparación / notas (opcional)</span><textarea name="notes" rows="3" maxlength="1000">${escapeHtml(r.notes||'')}</textarea></label>
    <datalist id="recipe-food-list">${state.foods.filter(f=>f.id!==id).map(f=>`<option value="${escapeHtml(foodLabels.toLabel.get(f.id))}"></option>`).join('')}</datalist>
  </div><p class="small-muted">Los valores por 100 g se calculan con los ingredientes y el peso final. Pesar la receta ya cocinada hace el cálculo más fiable, porque el agua que se pierde o se gana al cocinar cambia mucho el resultado. Es una estimación.</p>
  <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="submit" class="btn btn-primary">${food?'Guardar receta':'Crear receta'}</button></div></form>`;
  openModal(food?'Editar receta':'Nueva receta',html,{wide:true});
  const form=$('#recipe-form');
  const compute=()=>{const valid=rows.filter(x=>x.foodId&&Number(x.grams)>0);const t=recipeTotals(valid);const fw=Number(form.finalWeight.value)||t.rawWeight;const portions=Number(form.portions.value)||0;return {valid,t,fw,portions,per100:fw>0&&valid.length?{kcal:t.kcal*100/fw,p:t.p*100/fw,c:t.c*100/fw,f:t.f*100/fw}:null};};
  const update=()=>{const c=compute();$('#recipe-result').innerHTML=c.per100?`<strong>${fmt(c.per100.kcal)} kcal</strong> · P ${fmt1(c.per100.p)} g · HC ${fmt1(c.per100.c)} g · G ${fmt1(c.per100.f)} g <small>por 100 g</small><br><small>Receta completa: ${fmt(c.t.kcal)} kcal · ${fmt(c.fw)} g${c.portions?` · cada ración: ${fmt(c.fw/c.portions)} g y ${fmt(c.t.kcal/c.portions)} kcal`:''}</small>`:'Añade ingredientes con su cantidad.';};
  const renderRows=()=>{const box=$('#recipe-rows');if(box.contains(document.activeElement))document.activeElement.blur();box.innerHTML=rows.map((x,i)=>`<div class="recipe-row"><input class="food-picker" list="recipe-food-list" autocomplete="off" aria-label="Ingrediente ${i+1}" data-i="${i}" data-k="food" value="${escapeHtml(x.foodId?(foodLabels.toLabel.get(x.foodId)||''):(x.text||''))}" placeholder="Escribe para buscar…"><input type="number" min="0" max="5000" step="1" aria-label="Cantidad del ingrediente ${i+1}" data-i="${i}" data-k="grams" value="${escapeHtml(x.grams)}"><span class="small-muted">${x.foodId&&foodById(x.foodId)?.unit==='ml'?'ml':'g'}</span><button type="button" class="row-action danger" data-remove="${i}" aria-label="Quitar ingrediente ${i+1}">×</button></div>`).join('');update();};
  $('#recipe-rows').addEventListener('change',e=>{const i=Number(e.target.dataset.i);if(!rows[i])return;if(e.target.dataset.k==='food'){const fid=foodIdFromLabel(e.target.value);rows[i].foodId=fid||'';rows[i].text=e.target.value;if(!fid&&e.target.value.trim())toast('Elige el ingrediente de la lista que aparece al escribir.');renderRows();}});
  $('#recipe-rows').addEventListener('input',e=>{const i=Number(e.target.dataset.i);if(rows[i]&&e.target.dataset.k==='grams'){rows[i].grams=e.target.value;update();}});
  $('#recipe-rows').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(!b)return;rows.splice(Number(b.dataset.remove),1);if(!rows.length)rows.push({foodId:'',grams:100,text:''});renderRows();});
  $('#recipe-add-row').addEventListener('click',()=>{rows.push({foodId:'',grams:100,text:''});renderRows();$$('#recipe-rows .food-picker').at(-1)?.focus();});
  form.finalWeight.addEventListener('input',update);form.portions.addEventListener('input',update);
  renderRows();
  form.addEventListener('submit',e=>{
    e.preventDefault();const name=form.name.value.trim();const c=compute();
    if(!name){toast('Pon nombre a la receta.');return;}
    if(rows.some(x=>!x.foodId&&String(x.text||'').trim())){toast('Hay ingredientes sin elegir de la lista.');return;}
    if(!c.per100){toast('Añade al menos un ingrediente con cantidad.');return;}
    const obj={...(food||{}),edited:food?.library?true:food?.edited,id:food?.id||uid(),name,category:form.category.value,unit:'g',kcal:round(c.per100.kcal,1),p:round(c.per100.p,1),c:round(c.per100.c,1),f:round(c.per100.f,1),tags:food?.tags||[],source:'recipe',
      recipe:{...(food?.recipe||{}),items:c.valid.map(x=>({foodId:x.foodId,grams:Number(x.grams)})),finalWeight:Number(form.finalWeight.value)||null,portions:c.portions||null,notes:form.notes.value.trim().slice(0,1000)}};
    if(food)state.foods=state.foods.map(f=>f.id===food.id?obj:f);else state.foods.push(obj);
    saveState();closeModal();renderFoods();renderRecipes();if(currentDiet)renderDietEditor();toast('Receta guardada. Ya puedes usarla en las dietas.');
  });
}
/* ----- Vista de recetas ----- */
let recipeMoment='all';
function renderRecipes(){
  const grid=$('#recipes-grid');if(!grid)return;
  const q=$('#recipe-search').value.trim();const diet=$('#recipe-diet').value;
  const moments=window.JR_RECIPE_MOMENTS||{};
  $('#recipe-moments').innerHTML=[['all','Todas'],...Object.entries(moments),['quick','⚡ Rápidas'],['tupper','🥡 Tupper'],['season',`🌱 De temporada (${(window.JR_SEASONS||{})[window.JR_SEASON_NOW?.()]||''})`]].map(([k,l])=>`<button type="button" class="pc-chip ${recipeMoment===k?'active':''}" data-action="recipe-moment" data-id="${k}" aria-pressed="${recipeMoment===k}">${escapeHtml(l)}</button>`).join('');
  const list=state.foods.filter(f=>f.recipe&&textMatches(`${f.name} ${(f.recipe.items||[]).map(i=>foodById(i.foodId)?.name||'').join(' ')}`,q)
    &&(recipeMoment==='all'||(recipeMoment==='season'?(f.recipe.season||[]).includes(window.JR_SEASON_NOW?.()):recipeMoment==='quick'?!!f.recipe.quick:recipeMoment==='tupper'?!!f.recipe.tupper:((f.recipe.moments||[]).includes(recipeMoment)||(!f.recipe.moments&&recipeMoment==='main'))))
    &&(diet==='all'||(diet==='own'?!f.library:(f.recipe.diet||[]).includes(diet))));
  $('#recipe-count').textContent=`${list.length} receta(s)`;
  grid.innerHTML=list.map(f=>{
    const rw=rationWeight(f)||0;const k=rw/100;const kcal=f.kcal*k;const hp=kcal>0&&f.p*k*4/kcal>=0.3;
    const steps=String(f.recipe.notes||'').split('\n').map(x=>x.trim()).filter(Boolean);
    return `<article class="recipe-card"><div class="recipe-card-top"><h3>${escapeHtml(f.name)}</h3><span class="source-pill recipe">${escapeHtml(foodSourceLabel(f))}</span></div>
      <div class="recipe-tags">${(f.recipe.moments||[]).map(m=>`<span class="tag-pill">${escapeHtml(moments[m]||m)}</span>`).join('')}${(f.recipe.diet||[]).includes('vegan')?'<span class="tag-pill green">Vegana</span>':(f.recipe.diet||[]).includes('veg')?'<span class="tag-pill green">Vegetariana</span>':''}${hp?'<span class="tag-pill cyan">Alta en proteína</span>':''}${(f.recipe.season||[]).length?`<span class="tag-pill ${f.recipe.season.includes(window.JR_SEASON_NOW?.())?'green':''}">🌱 ${f.recipe.season.map(x=>(window.JR_SEASONS||{})[x]||x).join(' · ')}</span>`:''}${f.recipe.quick?'<span class="tag-pill yellow">⚡ Rápida</span>':''}${f.recipe.tupper?'<span class="tag-pill orange">🥡 Tupper</span>':''}</div>
      <div class="recipe-macros"><div><span>Ración</span><strong>${fmt(rw)} g</strong></div><div><span>Kcal</span><strong>${fmt(kcal)}</strong></div><div><span>Prot.</span><strong>${fmt1(f.p*k)} g</strong></div><div><span>HC</span><strong>${fmt1(f.c*k)} g</strong></div><div><span>Grasa</span><strong>${fmt1(f.f*k)} g</strong></div></div>
      <details><summary>Ingredientes y preparación</summary><ul>${(f.recipe.items||[]).map(it=>{const fd=foodById(it.foodId);return `<li>${escapeHtml(fd?foodDisplayName(fd):'Alimento no disponible')}: <strong>${fmt1(it.grams)} ${fd?.unit==='ml'?'ml':'g'}</strong></li>`;}).join('')}</ul>${steps.length?`<div class="recipe-steps">${steps.map(x=>`<p>${escapeHtml(x)}</p>`).join('')}</div>`:''}</details>
      <div class="recipe-actions"><button type="button" class="mini-btn" data-action="edit-food" data-id="${escapeHtml(f.id)}">Editar</button><button type="button" class="mini-btn" data-action="dup-recipe" data-id="${escapeHtml(f.id)}">Duplicar</button>${isBaseFood(f.id)?'':`<button type="button" class="row-action danger" data-action="delete-food" data-id="${escapeHtml(f.id)}">Eliminar</button>`}</div></article>`;
  }).join('')||'<p class="small-muted">No hay recetas con estos filtros.</p>';
}
function duplicateRecipe(id){
  const f=foodById(id);if(!f?.recipe)return;
  const copy={...f,id:uid(),name:`${f.name} (copia)`,library:false,edited:false,recipe:{...f.recipe,items:f.recipe.items.map(i=>({...i}))}};
  state.foods.push(copy);saveState();renderRecipes();renderFoods();toast('Receta duplicada: ya puedes adaptarla.');openRecipeModal(copy.id);
}
function deleteFood(id){const f=foodById(id);if(!f||isBaseFood(id))return;if(!confirm(`¿Eliminar ${f.name} de tu base de alimentos? Las dietas ya guardadas conservarán la referencia, pero no podrán calcular este ingrediente.`))return;markDeleted('foods',id);state.foods=state.foods.filter(x=>x.id!==id);saveState();renderFoods();renderRecipes();toast(f.recipe?'Receta eliminada.':'Alimento eliminado.');}

function setPlannerClient(id){showView('planner');refreshPlannerClientSelect(id);}
function generateDiet(){
  const client=getClient($('#planner-client').value);if(!client){toast('Selecciona primero un cliente.');return;}
  const st=getStructure();
  if(st.some(x=>!String(x.name).trim())){$('#structure-fold').open=true;return toast('Pon nombre a todas las comidas.');}
  if(st.some(x=>!(Number(x.share)>0)))return toast('Cada comida necesita un porcentaje mayor que 0.');
  if(Math.abs(structureSum(st)-100)>=0.5)return toast(`Los porcentajes suman ${fmt1(structureSum(st))} %: deben sumar 100 %. Pulsa «Ajustar a 100 %».`);
  const restrictions=String(client.restrictions||'').trim(), preferences=String(client.preferences||'').trim();
  const excluded=excludedNames(client);
  const alg=allergenLabels(clientAllergens(client));
  const dis=clientDislikes(client).map(dislikeLabel);
  if(restrictions||preferences||alg.length||dis.length){
    const msg=`Revisa antes de generar:\n\nRestricciones/alergias: ${restrictions||'No indicadas'}\nPreferencias: ${preferences||'No indicadas'}\nNo le gusta: ${dis.length?`${dis.join(', ')} (se evitan los alimentos y recetas que los llevan)`:'nada indicado'}\nAlérgenos marcados: ${alg.length?`${alg.join(', ')} (se excluyen todos los alimentos y recetas que los llevan según su nombre; detección orientativa)`:'NINGUNO'}\nAlimentos excluidos en la ficha: ${excluded.length?excluded.join(', '):'NINGUNO MARCADO'}\n\nEl generador solo evita los alimentos marcados como excluidos; no interpreta el texto libre.${excluded.length?'':' Si hay alergias o intolerancias, marca primero los alimentos afectados en la ficha.'}\n\n¿Continuar?`;
    if(!confirm(msg))return;
  }
  let days=calculateAndRender();if(!days)return;
  if(days.some(d=>d.targets.carbs<0)){toast('Con estas cifras los hidratos salen negativos. Baja la grasa o la proteína, o sube las calorías.');return;}
  const i=plannerInputs();
  const week=i.week?{train:i.train}:null;
  if(week){const tr=days.find(d=>d.id==='train'),re=days.find(d=>d.id==='rest');
    days=WEEK_NAMES.map((n,k)=>{const t=i.train.includes(k);const b=t?tr:re;return {id:`wk${k}`,kind:t?'train':'rest',label:`${n} · ${t?'entreno':'descanso'}`,targets:{...b.targets}};});
    if(!i.train.length&&!confirm('No has marcado ningún día de entrenamiento: los 7 días serán de descanso. ¿Continuar?'))return;
    if(i.train.length>=6&&!confirm(`Has marcado ${i.train.length} días de entreno (llevan más kcal que los de descanso). ¿Entrena de verdad ${i.train.length} días a la semana?`))return;}
  const structure=st.map(x=>({name:String(x.name).trim(),type:x.type,share:Number(x.share),time:x.time||''}));
  const quick=$('#opt-quick').checked,useRecipes=$('#opt-recipes').checked,noRepeat=$('#opt-norepeat')?.checked!==false;
  state.settings.planWeek=!!$('#opt-week')?.checked;state.settings.planTrainDays=plannerInputs().train;
  {const cl=getClient($('#planner-client').value);if(cl&&$('#opt-week')?.checked){cl.trainDays=[...plannerInputs().train];cl.updatedAt=new Date().toISOString();}}state.settings.planQuick=quick;state.settings.planRecipes=useRecipes;state.settings.planNoRepeat=noRepeat;
  const hist=noRepeat?planHistoryAvoid(client.id):{avoidDishes:new Set(),avoidRecipes:new Set()};
  const diet=makeDiet(client,{name:$('#diet-name').value.trim(),notes:$('#diet-notes').value.trim(),goal:$('#diet-goal').value,structure,days,quick,useRecipes,avoidDishes:hist.avoidDishes,avoidRecipes:hist.avoidRecipes,week,
    macro:{adjust:Number(i.adjust),rest:i.twoDays?Number(i.rest):null,protein:Number(i.protein),fatValue:days[0].targets.fatValue,fatMode:days[0].targets.fatMode}});
  state.settings.mealStructure=structure.map(x=>({...x}));
  state.diets.push(diet);saveState();currentDiet=diet;editingDietId=diet.id;currentDayId=diet.days[0].id;updatePlannerSummary();renderDietEditor();
  toast(diet.warnings.some(w=>!/^Dieta /.test(w))?'Propuesta creada con sustituciones. Revisa los avisos antes de entregarla.':'Propuesta creada. Revisa las equivalencias antes de entregarla.');
  $('#diet-editor').scrollIntoView({behavior:'smooth',block:'start'});
}
let currentDayId=null;
function currentDay(diet){return diet.days.find(d=>d.id===currentDayId)||diet.days[0];}
function renderDietEditor(){
  const editor=$('#diet-editor');
  // Si un campo del editor tiene el foco, se suelta antes de redibujar: su evento «change» (por blur)
  // se procesa ahora y no a mitad de la sustitución del HTML.
  if(editor.contains(document.activeElement))document.activeElement.blur();
  const diet=currentDiet||state.diets.find(d=>d.id===editingDietId);
  if(!diet){editor.classList.add('hidden');editor.innerHTML='';return;}
  currentDiet=diet;editor.classList.remove('hidden');
  if(syncSuppDoses(diet))saveState();
  const client=getClient(diet.clientId);const day=currentDay(diet);currentDayId=day.id;
  const totals=activeTotals(day);const target=day.targets||{};
  const excluded=excludedSet(client);const conflicts=dietConflicts(diet);const warnings=Array.isArray(diet.warnings)?diet.warnings:[];
  editor.innerHTML=`<div class="diet-head"><div><div class="eyebrow">PROPUESTA EDITABLE · ${new Date(diet.createdAt).toLocaleDateString('es-ES')}</div><h2>${escapeHtml(diet.name)}</h2><p>${escapeHtml(client?.name||diet.clientName||'Cliente')} · ${escapeHtml(goalLabel(diet.goal||client?.goal))}${diet.notes?` · ${escapeHtml(diet.notes)}`:''}</p></div><div class="diet-actions"><button type="button" class="btn btn-primary" data-action="share-diet">🔗 Enviar al cliente</button><button type="button" class="btn btn-secondary" data-action="adjust-diet" title="Cambia los días de entreno o las kcal sin rehacer el plan: se mantienen los platos y se ajustan las cantidades">✏️ Ajustar plan</button><button type="button" class="btn btn-secondary" data-action="reroll-diet" title="Cambia los alimentos de todo el plan manteniendo objetivos, comidas, ayuno, comidas libres y suplementos">🎲 Nuevas variantes</button><button type="button" class="btn btn-secondary" data-action="print-diet">PDF</button><details class="more-menu"><summary class="btn btn-ghost">⋯ Más</summary><div class="more-list"><button type="button" data-action="shopping-list">🛒 Lista de la compra</button><button type="button" data-action="copy-diet">📋 Copiar a otro cliente</button><button type="button" data-action="eatout-guide">🍽 Comer fuera</button><button type="button" data-action="save-template">⭐ Guardar como plantilla</button><button type="button" data-action="export-word">↓ Descargar Word</button><button type="button" data-action="save-diet">💾 Guardar cambios</button></div></details></div></div>
  ${weekOverviewHtml(diet,day)}
  ${diet.days.length>1?`<div class="day-tabs" role="group" aria-label="Tipo de día">${diet.days.map(d=>`<button type="button" class="day-tab ${d.id===day.id?'active':''}" aria-pressed="${d.id===day.id}" data-action="select-day" data-day="${d.id}">${escapeHtml(dayTitle(d))}<small>${fmt(d.targets.kcal)} kcal objetivo</small></button>`).join('')}</div>`:''}
  <div class="diet-summary" id="diet-summary"><div class="summary-chip"><small>Calorías elegidas${diet.days.length>1?` · ${escapeHtml(day.label.replace('Día de ','').toLowerCase())}`:''}</small><strong>${fmt(totals.kcal)} kcal</strong></div><div class="summary-chip"><small>Proteínas</small><strong>${fmt1(totals.p)} g</strong></div><div class="summary-chip"><small>Hidratos</small><strong>${fmt1(totals.c)} g</strong></div><div class="summary-chip"><small>Grasas</small><strong>${fmt1(totals.f)} g</strong></div></div>
  ${(()=>{const st=supplementTotals(diet,day);return st.kcal>0?`<div class="supp-total">Con suplementos: <strong>${fmt(totals.kcal+st.kcal)} kcal</strong> · P ${fmt1(totals.p+st.p)} g · HC ${fmt1(totals.c+st.c)} g · G ${fmt1(totals.f+st.f)} g</div>`:'';})()}
  <div class="microcopy" style="margin:0 0 12px">Objetivo calculado${day.label?` (${escapeHtml(day.label.toLowerCase())})`:''}: ${fmt(target.kcal)} kcal · ${fmt(target.protein)} g proteína · ${fmt(target.carbs)} g hidratos · ${fmt(target.fat)} g grasas${target.fatPct?` (${fmt(target.fatPct)} % de las kcal)`:''}. Los totales de arriba corresponden a la alternativa seleccionada en cada comida.</div>
  ${conflicts.length?`<div class="diet-alert danger" role="alert"><strong>⚠ ${conflicts.length} ingrediente(s) excluido(s) en la ficha del cliente</strong><ul>${conflicts.map(c=>`<li>${escapeHtml(c.meal)} · Alternativa ${c.option}: ${escapeHtml(c.food)}</li>`).join('')}</ul></div>`:''}
  ${warnings.length?`<details class="diet-alert"><summary>Avisos del generador (${warnings.length}): sustituciones por exclusiones del cliente · pulsa para revisarlas</summary><ul>${warnings.map(w=>`<li>${escapeHtml(w)}</li>`).join('')}</ul></details>`:''}
  <details class="plan-panel plan-charts" open><summary><span>📊 Reparto del día</span><small>kcal de proteínas, hidratos y grasas en cada comida</small></summary><div id="plan-charts-area"></div></details>
  ${planPanelsHtml(diet)}
  ${foodDatalistHtml(excluded)}
  ${day.meals.map(meal=>renderMealCard(diet,day,meal,excluded)).join('')}
  <div class="dashboard-note"><span class="note-icon">ⓘ</span><div><strong>Control de calidad obligatorio</strong><p>Comprueba que cada alternativa es adecuada y nutricionalmente equivalente a las demás, que los pesos crudo/cocinado están correctamente identificados y que no hay alimentos incompatibles. La selección de una alternativa por comida determina el total diario.</p></div></div>`;
  renderPlanCharts(day);
}
/* 1.17.0 · Reparto del día: kcal de cada macro por comida (alternativa seleccionada) y total frente al objetivo. */
function renderPlanCharts(day){
  const box=$('#plan-charts-area');if(!box||!window.JRProgress?.hbarChart)return;box.innerHTML='';
  const P=JRProgress.PAL;const keys=[{label:'Proteínas',color:P[0]},{label:'Hidratos',color:P[1]},{label:'Grasas',color:P[2]}];
  const row=(label,s,extra)=>({label,parts:[s.p*4,s.c*4,s.f*9],tip:[label,`${fmt(s.kcal)} kcal${extra||''}`,`P ${fmt1(s.p)} g · HC ${fmt1(s.c)} g · G ${fmt1(s.f)} g`],valueLabel:`${fmt(s.kcal)} kcal`});
  const rows=day.meals.map(m=>{const o=m.options[m.selected||0]||m.options[0];const s=o?sumIngredients(o.ingredients):{kcal:0,p:0,c:0,f:0};return row(m.name,s);}).filter(r=>r.parts.some(v=>v>0));
  if(!rows.length){box.innerHTML='<p class="small-muted">Añade alimentos para ver el reparto.</p>';return;}
  JRProgress.hbarChart(box,{rows,keys,fmtTick:v=>fmt(v),aria:'kcal de proteínas, hidratos y grasas por comida'});
  const tot=activeTotals(day);const tg=day.targets||{};const k=tot.p*4+tot.c*4+tot.f*9||1;
  const pct=(g,f)=>fmt(g*f/k*100);
  const tgt=Number(tg.kcal)>0?[['Proteínas',tot.p,Number(tg.protein)],['Hidratos',tot.c,Number(tg.carbs)],['Grasas',tot.f,Number(tg.fat)]]:[];
  const p=document.createElement('p');p.className='small-muted';p.textContent=`Del total: proteínas ${pct(tot.p,4)} %, hidratos ${pct(tot.c,4)} %, grasas ${pct(tot.f,9)} % de las kcal.`;box.append(p);
  if(tgt.length){const h=document.createElement('p');h.className='pc-title';h.textContent='Macros elegidos frente al objetivo del día';box.append(h);const t2=document.createElement('div');box.append(t2);
    JRProgress.hbarChart(t2,{rows:tgt.map(([l,g,o],i)=>({label:l,v:o>0?g/o*100:0,color:P[i],valueLabel:`${fmt(o>0?g/o*100:0)} %`,tip:[l,`${fmt1(g)} g de ${fmt(o)} g objetivo`]})),domain:[0,Math.max(120,...tgt.map(([,g,o])=>o>0?g/o*100:0))],fmtTick:v=>`${fmt(v)} %`,aria:'Macros elegidos frente al objetivo'});}
}
function planPanelsHtml(diet){
  const f=diet.fasting;const firstDay=diet.days[0];
  const outside=diet.days.flatMap(d=>d.meals.filter(m=>m.time&&!inFastingWindow(f,m.time)).map(m=>`${d.label?`${d.label} · `:''}${m.name} (${m.time})`));
  const fasting=`<details class="plan-panel" ${f.mode!=='none'?'open':''}><summary><span>⏱ Ayuno intermitente y horarios</span><small>${f.mode==='none'?'Sin ayuno':escapeHtml(fastingSummary(f))}</small></summary>
    <div class="form-grid three-col"><label class="field"><span>Protocolo</span><select data-role="fasting-mode">${Object.entries(FASTING).map(([k,v])=>`<option value="${k}" ${k===f.mode?'selected':''}>${v.label}</option>`).join('')}</select></label>
    ${f.mode!=='none'?`<label class="field"><span>Primera comida (abre la ventana)</span><input type="time" data-role="fasting-start" value="${escapeHtml(f.start)}"></label><label class="field"><span>Última comida (cierra la ventana)</span><input type="time" data-role="fasting-end" value="${escapeHtml(f.end)}"></label>`:''}</div>
    ${f.mode!=='none'?`<label class="field"><span>Indicaciones durante el ayuno (opcional)</span><input data-role="fasting-notes" maxlength="200" value="${escapeHtml(f.notes)}" placeholder="Ej. Agua, café o infusiones sin azúcar; nada con calorías."></label>
    <div class="structure-actions"><button type="button" class="mini-btn" data-action="fasting-spread">Repartir las horas de las comidas dentro de la ventana</button></div>
    ${outside.length?`<div class="diet-alert danger">Comidas fuera de la ventana: ${outside.map(escapeHtml).join(', ')}.</div>`:''}
    <p class="small-muted">El ayuno intermitente no es adecuado para todo el mundo: embarazo o lactancia, antecedentes de trastornos de la conducta alimentaria, diabetes con medicación que puede bajar la glucosa, menores o personas con bajo peso, entre otros. Valóralo de forma individual y, si hay una condición clínica, con supervisión sanitaria.</p>`:'<p class="small-muted">Elige un protocolo para fijar una ventana de comidas. La hora de cada comida se cambia en su cabecera.</p>'}
  </details>`;
  const free=`<details class="plan-panel" ${diet.freeMeals.length?'open':''}><summary><span>🍕 Comidas libres</span><small>${diet.freeMeals.length?`${diet.freeMeals.length} pautada(s)`:'Ninguna'}</small></summary>
    <p class="small-muted">Comidas fuera del plan («comida trampa» o libre). No se suman al total diario; si indicas sus kcal aproximadas verás el impacto estimado en la semana.</p>
    ${diet.freeMeals.map((fm,i)=>{const imp=freeMealImpact(diet,fm);return `<div class="free-meal"><div class="free-grid">
      <label class="field"><span>Nombre</span><input data-role="free-field" data-field="name" data-i="${i}" value="${escapeHtml(fm.name)}" maxlength="50"></label>
      <label class="field"><span>Cuándo</span><input data-role="free-field" data-field="when" data-i="${i}" value="${escapeHtml(fm.when)}" maxlength="60" placeholder="Ej. Sábado por la noche"></label>
      <label class="field"><span>Veces por semana</span><input type="number" min="1" max="7" step="1" data-role="free-field" data-field="times" data-i="${i}" value="${escapeHtml(fm.times||1)}"></label>
      <label class="field"><span>Sustituye a</span><select data-role="free-field" data-field="replaces" data-i="${i}"><option value="">Ninguna (es extra)</option>${firstDay.meals.map(m=>`<option value="${escapeHtml(m.id)}" ${m.id===fm.replaces?'selected':''}>${escapeHtml(m.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Kcal aproximadas (opcional)</span><input type="number" min="0" max="5000" step="50" data-role="free-field" data-field="kcal" data-i="${i}" value="${fm.kcal??''}"></label>
      <label class="field free-notes"><span>Indicaciones para el cliente</span><input data-role="free-field" data-field="notes" data-i="${i}" value="${escapeHtml(fm.notes)}" maxlength="200" placeholder="Ej. Disfrútala sin culpa y vuelve al plan en la siguiente comida."></label>
    </div><div class="free-foot"><span class="small-muted">${imp?`Impacto estimado: ${imp.weekly>0?'+':''}${fmt(imp.weekly)} kcal a la semana (≈ ${imp.daily>0?'+':''}${fmt(imp.daily)} kcal/día de media)${imp.replacedName?`; ya descuenta ${escapeHtml(imp.replacedName)} (${fmt(imp.replacedKcal)} kcal)`:''}. Es una estimación.`:'Sin estimación de kcal.'}</span><button type="button" class="row-action danger" data-action="free-remove" data-i="${i}">Quitar</button></div></div>`;}).join('')}
    <div class="structure-actions"><button type="button" class="mini-btn" data-action="free-add">＋ Añadir comida libre</button></div></details>`;
  return fasting+free+supplementsPanelHtml(diet)+challengePanelHtml(diet);
}
const suppCatalog = id => G?.SUPPLEMENTS.find(x=>x.id===id)||null;
function suggestDose(cat,client){
  if(!cat||!cat.dose||cat.dose.type==='none')return '';
  const w=Number(client?.weight)||0;const d=cat.dose;const dec=cat.unit==='mg'?0:(d.max*w>=20?0:1);
  const n=v=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:dec}).format(v);
  if(d.type==='perkg'&&w)return `${n(w*d.min)}${d.max!==d.min?`-${n(w*d.max)}`:''} ${cat.unit} por ${d.per} (${d.label||`${fmt1(d.min)}${d.max!==d.min?`-${fmt1(d.max)}`:''} ${cat.unit}/kg`})`;
  if(d.type==='fixed')return `${fmt1(d.min)}-${fmt1(d.max)} ${cat.unit} por ${d.per}`;
  return '';
}
function suggestExtras(cat,client){
  const w=Number(client?.weight)||0;if(!cat?.extras||!w)return [];
  return cat.extras.map(e=>`${e.label}: ${new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(w*e.perkg[0])}${e.perkg[1]!==e.perkg[0]?`-${new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(w*e.perkg[1])}`:''} ${e.unit}/${e.per} (${fmt1(e.perkg[0])}${e.perkg[1]!==e.perkg[0]?`-${fmt1(e.perkg[1])}`:''} ${e.unit}/kg)${e.note?`, ${e.note}`:''}`);
}
function suppWarnings(sp,cat,client,diet){
  const out=[];const a=Number(sp.amount);
  if(cat?.id==='caffeine'&&Number.isFinite(a)){
    if(a>cat.daily)out.push(`${fmt(a)} mg de cafeína supera los 400 mg/día que EFSA considera sin riesgo en adultos sanos.`);
    else if(a>cat.single)out.push(`${fmt(a)} mg en una toma supera los 200 mg que EFSA considera sin riesgo para una toma suelta: valora la tolerancia individual.`);
  }
  if(sp.foodId&&excludedSet(client).has(sp.foodId))out.push(`«${foodById(sp.foodId)?.name}» está excluido en la ficha del cliente.`);
  if(cat?.id==='creatine'&&sportOf(client)?.weightClass)out.push('Deporte con categoría de peso: la creatina puede subir algo el peso por agua; tenlo en cuenta en el corte.');
  return out;
}
const suppApplies = (sp,day) => {const k=dayKind(day);return sp.days==='all'||(sp.days==='train'&&(k==='train'||k==='all'))||(sp.days==='rest'&&(k==='rest'||k==='all'));};
function supplementTotals(diet,day){
  return (diet.supplements||[]).filter(sp=>sp.foodId&&Number(sp.amount)>0&&suppApplies(sp,day)).reduce((a,sp)=>{const f=foodById(sp.foodId);if(!f)return a;const m=macroOf(f,sp.amount);a.kcal+=m.kcal;a.p+=m.p;a.c+=m.c;a.f+=m.f;return a;},{kcal:0,p:0,c:0,f:0});
}
/* 1.34.0 · Reto semanal del cliente (página del cliente). «Automático» = uno distinto cada semana. */
function challengePanelHtml(diet){
  const L=window.JR_CHALLENGES||[];if(!L.length)return '';const v=diet.challenge||'auto';const now=window.JR_CHALLENGE_AUTO?.(window.JR_WEEK_KEY());
  const client=getClient(diet.clientId);const last=challengeHistory(client).slice(-3).reverse();
  return `<details class="plan-panel"><summary><span>🎯 Reto semanal</span><small>${v==='none'?'Sin retos':v==='auto'?'Automático':escapeHtml(L.find(x=>x.id===v)?.title||'')}</small></summary>
    <p class="small-muted">El cliente ve en su página un reto de hábitos para la semana (lunes a domingo) y marca cada día que lo cumple. Se supera con ${window.JR_CHALLENGE_GOAL||5} de 7 días (la legumbre y el pescado, con 3) y te llega con su registro. Si eliges uno fijo, reenvía el plan.</p>
    <label class="field"><span>Reto</span><select data-role="challenge"><option value="auto" ${v==='auto'?'selected':''}>🔄 Automático: uno distinto cada semana${now?` (esta semana: ${escapeHtml(now.title)})`:''}</option>${L.map(x=>`<option value="${x.id}" ${v===x.id?'selected':''}>${x.icon} ${escapeHtml(x.title)}</option>`).join('')}<option value="none" ${v==='none'?'selected':''}>Sin retos</option></select></label>
    ${last.length?`<p class="small-muted">Últimos retos: ${last.map(r=>`${escapeHtml(r.title)} ${r.done}/${r.goal} ${r.won?'🏆':''}`).join(' · ')}</p>`:''}</details>`;
}
function challengeHistory(client){
  const L=window.JR_CHALLENGES||[];return Object.entries(client?.challenges||{}).sort(([a],[b])=>a.localeCompare(b)).map(([w,[id,done]])=>{const c=L.find(x=>x.id===id);const goal=c?.goal||window.JR_CHALLENGE_GOAL||5;return {week:w,id,done,goal,won:done>=goal,title:c?.title||id};});
}
function sanitizeChallenges(rt){const out={};const ids=new Set((window.JR_CHALLENGES||[]).map(x=>x.id));(Array.isArray(rt)?rt:[]).slice(0,12).forEach(r=>{if(!Array.isArray(r)||!/^\d{4}-\d{2}-\d{2}$/.test(String(r[0]))||!ids.has(String(r[1])))return;const d=Math.round(Number(r[2]));if(d>=0&&d<=7)out[String(r[0])]=[String(r[1]),d];});return out;}
function supplementsPanelHtml(diet){
  if(!G)return '';
  const client=getClient(diet.clientId)||{};const list=diet.supplements||[];
  return `<details class="plan-panel" ${list.length?'open':''}><summary><span>💊 Suplementación</span><small>${list.length?`${list.length} pautado(s)`:'Ninguno'}</small></summary>
    <p class="small-muted">${escapeHtml(G.SUPPLEMENT_NOTE)}</p>
    ${list.map((sp,i)=>{const cat=suppCatalog(sp.catalogId);const sug=suggestDose(cat,client);const f=sp.foodId?foodById(sp.foodId):null;const m=f&&Number(sp.amount)>0?macroOf(f,sp.amount):null;const warns=suppWarnings(sp,cat,client,diet);
      return `<div class="supp"><div class="supp-grid">
        <label class="field"><span>Suplemento</span><input data-role="supp-field" data-field="name" data-i="${i}" value="${escapeHtml(sp.name)}" maxlength="90"></label>
        <label class="field"><span>Cantidad</span><div class="input-pair"><input type="number" min="0" max="5000" step="0.1" data-role="supp-field" data-field="amount" data-i="${i}" value="${sp.amount??''}" aria-label="Cantidad"><input class="unit-input" data-role="supp-field" data-field="unit" data-i="${i}" value="${escapeHtml(sp.unit||'')}" maxlength="10" aria-label="Unidad"></div></label>
        <label class="field"><span>Por kg de peso</span><div class="input-pair"><input type="number" min="0" max="50" step="0.001" data-role="supp-field" data-field="perKg" data-i="${i}" value="${sp.perKg??''}" placeholder="—" aria-label="Cantidad por kg de peso"><span class="unit-input">${escapeHtml(sp.unit||'')}/kg</span></div></label>
        <label class="field"><span>Cuándo</span><input data-role="supp-field" data-field="timing" data-i="${i}" value="${escapeHtml(sp.timing||'')}" maxlength="140"></label>
        <label class="field"><span>Días</span><select data-role="supp-field" data-field="days" data-i="${i}">${Object.entries(G.DAYS).map(([k,v])=>`<option value="${k}" ${k===sp.days?'selected':''}>${v}</option>`).join('')}</select></label>
        <label class="field supp-notes"><span>Indicaciones para el cliente</span><input data-role="supp-field" data-field="notes" data-i="${i}" value="${escapeHtml(sp.notes||'')}" maxlength="200"></label>
      </div>
      ${Number(sp.perKg)>0?`<div class="supp-perkg">⚖️ ${fmt1(sp.perKg)} ${escapeHtml(sp.unit||'')}/kg × ${client.weight?`${fmt1(client.weight)} kg`:'(sin peso en la ficha)'}${client.weight?` = <strong>${fmt1(sp.amount)} ${escapeHtml(sp.unit||'')}</strong>${suppCatalog(sp.catalogId)?.dose?.floor&&Number(client.weight)*sp.perKg<suppCatalog(sp.catalogId).dose.floor?` (mínimo ${fmt1(suppCatalog(sp.catalogId).dose.floor)} ${escapeHtml(sp.unit||'')})`:''}`:''}. Se recalcula sola cuando cambia su peso.</div>`:''}
      ${cat&&cat.id!=='custom'?`<div class="supp-info">${sug?`<strong>Referencia para ${fmt1(client.weight)} kg:</strong> ${escapeHtml(sug)}<br>`:''}${suggestExtras(cat,client).map(x=>`${escapeHtml(x)}<br>`).join('')}${escapeHtml(cat.evidence)}${cat.caution?`<br><em>${escapeHtml(cat.caution)}</em>`:''}</div>`:''}
      ${warns.map(w=>`<div class="diet-alert danger">${escapeHtml(w)}</div>`).join('')}
      <div class="free-foot"><span class="small-muted">${m?`Aporta ${fmt(m.kcal)} kcal · P ${fmt1(m.p)} g · HC ${fmt1(m.c)} g · G ${fmt1(m.f)} g (se suma en «con suplementos» los días que se toma)`:''}</span><button type="button" class="row-action danger" data-action="supp-remove" data-i="${i}">Quitar</button></div></div>`;}).join('')}
    <div class="structure-actions"><select class="supp-add" data-role="supp-add" aria-label="Añadir suplemento"><option value="">＋ Añadir suplemento…</option>${G.SUPPLEMENTS.map(x=>`<option value="${x.id}">${escapeHtml(x.name)}</option>`).join('')}</select></div></details>`;
}
function addSupplement(diet,catId){
  const cat=suppCatalog(catId);if(!cat)return;const client=getClient(diet.clientId)||{};const w=Number(client.weight)||0;
  let amount=null;
  if(cat.dose.type==='perkg'&&w)amount=round(Math.max(w*cat.dose.min,cat.dose.floor||0),cat.unit==='mg'?0:1);
  if(cat.dose.type==='fixed')amount=cat.dose.min;
  if(cat.id==='caffeine'&&amount>cat.single)amount=cat.single;
  const food=cat.food?foodByName(cat.food):null;
  const days={caffeine:'train','carbs-intra':'train',bicarbonate:'comp',electrolytes:'train',nitrate:'train',hmb:'train'}[cat.id]||'all';
  // 1.34.0: dosis por kg (perKg) cuando el catálogo la da por peso; la cafeína no, porque se limita a 200 mg por toma.
  const perKg=cat.dose.type==='perkg'&&cat.id!=='caffeine'?cat.dose.min:null;
  diet.supplements.push({id:uid(),catalogId:cat.id,name:cat.id==='custom'?'':cat.name,amount,perKg,unit:cat.unit==='g/h'?'g/h':cat.unit,timing:cat.timing,days,notes:'',foodId:food?.id||''});
}
/* 1.34.0 · Suplementos por kg de peso: si tienen perKg, la cantidad = peso actual de la ficha × perKg (con el mínimo
   del catálogo, p. ej. 3 g de creatina). Se recalcula al abrir el plan, al enviarlo y al exportarlo. */
function suppDoseFor(sp,client){
  const pk=Number(sp.perKg),w=Number(client?.weight)||0;if(!(pk>0)||!w)return null;
  const floor=suppCatalog(sp.catalogId)?.dose?.floor||0;const v=Math.max(w*pk,floor);
  return sp.unit==='mg'?Math.round(v):Math.round(v*10)/10;
}
function syncSuppDoses(diet){
  const client=getClient(diet?.clientId);let changed=false;
  (diet?.supplements||[]).forEach(sp=>{const v=suppDoseFor(sp,client);if(v!==null&&v!==sp.amount){sp.amount=v;changed=true;}});
  return changed;
}
/* Buscador de alimentos del editor: una única lista compartida (datalist) en lugar de un desplegable
   con toda la base por ingrediente, que con BEDCA serían decenas de miles de opciones. */
let foodLabels={toId:new Map(),toLabel:new Map()};
function buildFoodLabels(){
  const toId=new Map(),toLabel=new Map();
  state.foods.forEach(f=>{let label=foodDisplayName(f)+(f.source==='BEDCA'?' · BEDCA':'')+(f.recipe?' · receta':'');if(toId.has(label))label+=` · ${f.id}`;toId.set(label,f.id);toLabel.set(f.id,label);});
  foodLabels={toId,toLabel};return foodLabels;
}
function foodDatalistHtml(excluded){
  const {toLabel}=buildFoodLabels();
  return `<datalist id="diet-food-list">${state.foods.map(f=>`<option value="${escapeHtml(toLabel.get(f.id))}"${excluded.has(f.id)?' label="⚠ EXCLUIDO EN LA FICHA"':(f.review?' label="Revisar valores de la fuente"':'')}></option>`).join('')}</datalist>`;
}
function foodIdFromLabel(text){return foodLabels.toId.get(String(text||'').trim());}
/* 1.23.1 · Receta desglosada con las cantidades ya adaptadas a la persona (crudo, lo que hay que pesar). */
function recipeBreakdownHtml(option,diet){
  const client=getClient(diet.clientId)||{};
  return option.ingredients.map(ing=>{
    const f=foodById(ing.foodId);const r=f?.recipe;if(!r?.items?.length)return '';
    const base=r.finalWeight||r.items.reduce((a,x)=>a+(Number(x.grams)||0),0)||0;if(!base)return '';const k=Number(ing.grams)/base;
    const rows=r.items.map(it=>{const x=foodById(it.foodId);return x?`<li><span>${escapeHtml(foodDisplayName(x))}</span><strong>${fmtQty(it.grams*k)} ${x.unit==='ml'?'ml':'g'}</strong></li>`:'';}).join('');
    return `<details class="recipe-detail" open><summary>🍳 ${escapeHtml(f.name)} · cantidades para ${escapeHtml(client.name||'esta persona')}</summary><ul class="recipe-ings">${rows}</ul>${r.notes?`<p class="recipe-steps">${escapeHtml(r.notes)}</p>`:''}<small class="small-muted">Pesa los ingredientes en crudo. Ya incluye lo necesario para cuadrar las macros de esta comida; el resto de filas de la alternativa son complementos.</small></details>`;
  }).join('');
}
/* 1.25.0 · Tabla semanal: filas = comidas, columnas = días; en cada celda, hora y plato de la alternativa elegida. */
function weekGrid(diet){
  if(!diet.week)return null;
  const names=[];diet.days.forEach(d=>d.meals.forEach(m=>{if(!names.includes(m.name))names.push(m.name);}));
  const dish=o=>o?(o.dish||o.ingredients.map(i=>foodDisplayName(foodById(i.foodId)||{name:'?'})).slice(0,3).join(', ')):'—';
  return {names,rows:names.map(n=>diet.days.map(d=>{const m=d.meals.find(x=>x.name===n);if(!m)return null;return {time:m.time||'',text:dish(m.options[Math.min(m.selected||0,m.options.length-1)])};}))};
}
function weekOverviewHtml(diet,day){
  const g=weekGrid(diet);if(!g)return '';
  return `<details class="plan-panel week-overview" open><summary><span>📅 Semana</span><small>${diet.days.filter(d=>dayKind(d)==='train').length} día(s) de entreno</small></summary>
    <div class="week-scroll"><table class="week-table"><thead><tr><th></th>${diet.days.map(d=>`<th class="${dayKind(d)==='train'?'train':'rest'} ${d.id===day.id?'sel':''}"><button type="button" data-action="select-day" data-day="${d.id}">${escapeHtml(d.label.split(' · ')[0].slice(0,3))}<small>${dayKind(d)==='train'?'entreno':'descanso'}</small></button></th>`).join('')}</tr></thead>
    <tbody>${g.names.map((n,r)=>`<tr><th scope="row">${escapeHtml(n)}</th>${g.rows[r].map(c=>`<td>${c?`${c.time?`<small>${escapeHtml(c.time)}</small>`:''}${escapeHtml(c.text)}`:'<span class="small-muted">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small-muted">Pulsa un día para editar sus comidas. Cada día lleva platos distintos a los de los dos días anteriores.</p></details>`;
}
function weekDocHtml(diet){
  const g=weekGrid(diet);if(!g)return '';const esc=escapeHtml;
  return `<h2>Semana</h2><table style="border-collapse:collapse;width:100%;font-size:8pt"><thead><tr><th style="border:1px solid #bbb;padding:3px"></th>${diet.days.map(d=>`<th style="border:1px solid #bbb;padding:3px;background:#eee">${esc(d.label.split(' · ')[0].slice(0,3))}<br>${dayKind(d)==='train'?'entreno':'descanso'}</th>`).join('')}</tr></thead><tbody>${g.names.map((n,r)=>`<tr><th style="border:1px solid #bbb;padding:3px;text-align:left">${esc(n)}</th>${g.rows[r].map(c=>`<td style="border:1px solid #bbb;padding:3px;vertical-align:top">${c?`${c.time?`<b>${esc(c.time)}</b> `:''}${esc(c.text)}`:'—'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function renderMealCard(diet,day,meal,excluded=new Set()){
  const d=`data-day="${escapeHtml(day.id)}" data-meal="${escapeHtml(meal.id)}"`;
  const outside=meal.time&&!inFastingWindow(diet.fasting,meal.time);
  return `<article class="meal-card" data-meal-id="${escapeHtml(meal.id)}"><div class="meal-header"><div class="meal-title"><input class="meal-name-input" data-role="meal-name" ${d} value="${escapeHtml(meal.name)}" aria-label="Nombre de la comida" maxlength="40"><small>${escapeHtml(MEAL_TYPES[meal.type]?.label||'')} · ${Math.round(meal.share*100)} % del día</small></div><div class="meal-meta">${outside?'<span class="excluded-badge">Fuera de la ventana de ayuno</span>':''}<label class="meal-time"><span>Hora</span><input type="time" data-role="meal-time" ${d} value="${escapeHtml(meal.time||'')}"></label><button type="button" class="row-action" data-action="reroll-meal" ${d} title="Cambia solo los platos de esta comida; el resto del plan no se toca">🎲 Otra</button></div></div><div class="meal-body"><div class="option-switch">${meal.options.map((o,i)=>`<button type="button" aria-pressed="${i===(meal.selected||0)}" class="option-tab ${i===(meal.selected||0)?'active':''}" data-action="select-option" ${d} data-option="${i}">${optionTitle(o,i)}${i===(meal.selected||0)?' · Seleccionada':''}</button>`).join('')}</div>${meal.options.map((option,oi)=>{
    const sum=sumIngredients(option.ingredients);
    return `<div class="option-panel ${oi===(meal.selected||0)?'active':''}" data-option-panel="${oi}">${option.dish?`<div class="dish-name">🍽 ${escapeHtml(option.dish)}</div>`:''}<table class="ingredient-table"><thead><tr><th>ALIMENTO</th><th>CANTIDAD</th><th>KCAL</th><th>PROTEÍNA</th><th>HC</th><th>GRASA</th><th></th></tr></thead><tbody>${option.ingredients.map((ing,ii)=>{
      const food=foodById(ing.foodId);if(!food)return `<tr><td colspan="7">Alimento no disponible (ID ${escapeHtml(ing.foodId)})</td></tr>`;
      const m=macroOf(food,ing.grams);
      const isExcluded=excluded.has(food.id)||(food.recipe?.items||[]).some(it=>excluded.has(it.foodId));
      return `<tr class="${isExcluded?'excluded-row':''}"><td><input class="food-picker" list="diet-food-list" autocomplete="off" aria-label="Alimento (escribe para buscar)" value="${escapeHtml(foodLabels.toLabel.get(food.id)||food.name)}" data-role="ingredient-food" ${d} data-option="${oi}" data-index="${ii}"><div class="small-muted">${isExcluded?`<span class="excluded-badge">${excluded.has(food.id)?'Excluido en la ficha':'La receta lleva un excluido'}</span> `:''}${food.review?`<span class="review-badge" title="${escapeHtml(food.review)}">Revisar valores</span> `:''}${food.recipe?`<span class="source-pill recipe">Receta · ≈ ${fmt1(ing.grams/(rationWeight(food)||ing.grams))} ración(es)</span> `:''}</div></td><td><input type="number" min="0" max="1000" step="1" value="${ing.grams}" aria-label="Cantidad en ${food.unit==='ml'?'mililitros':'gramos'}" data-role="ingredient-grams" ${d} data-option="${oi}" data-index="${ii}"><span class="unit-suffix">${food.unit==='ml'?'ml':'g'}</span>${portionText(food,ing.grams)?`<small class="portion-hint">${escapeHtml(portionText(food,ing.grams))}</small>`:''}</td><td>${fmt(m.kcal)}</td><td>${fmt1(m.p)} g</td><td>${fmt1(m.c)} g</td><td>${fmt1(m.f)} g</td><td><button type="button" class="remove-ingredient" title="Eliminar ingrediente" aria-label="Eliminar ${escapeHtml(food.name)}" data-action="remove-ingredient" ${d} data-option="${oi}" data-index="${ii}">×</button></td></tr>`;
    }).join('')}</tbody></table>${recipeBreakdownHtml(option,diet)}<div class="meal-foot"><div><input class="food-picker add-food-select" list="diet-food-list" autocomplete="off" placeholder="＋ Buscar alimento para añadir…" aria-label="Alimento para añadir (escribe para buscar)" data-role="add-food-select" ${d} data-option="${oi}"><button type="button" class="mini-btn" data-action="add-ingredient" ${d} data-option="${oi}">Añadir</button>${recipeSelectHtml(meal,d,oi)}</div><div class="food-total-note">Total alternativa: <strong>${fmt(sum.kcal)} kcal</strong> · P ${fmt1(sum.p)} / HC ${fmt1(sum.c)} / G ${fmt1(sum.f)} g</div></div></div>`;
  }).join('')}</div></article>`;
}
const MEAL_TO_MOMENT = {breakfast:'breakfast',snack:'snack',afternoon:'snack',late:'snack',lunch:'main',dinner:'main',pre:'snack',post:'post'};
function recipeSelectHtml(meal,d,oi){
  const recipes=state.foods.filter(f=>f.recipe);if(!recipes.length)return '';
  const mom=MEAL_TO_MOMENT[meal.type]||'main';const fit=recipes.filter(f=>(f.recipe.moments||['main']).includes(mom));const rest=recipes.filter(f=>!fit.includes(f));
  const opt=f=>`<option value="${escapeHtml(f.id)}">${escapeHtml(f.name)}</option>`;
  return `<select class="recipe-use" data-role="use-recipe" ${d} data-option="${oi}" aria-label="Usar una receta en esta alternativa"><option value="">🍳 Usar receta en esta alternativa…</option>${fit.length?`<optgroup label="Recomendadas para ${escapeHtml(MEAL_TYPES[meal.type]?.label||'esta comida')}">${fit.map(opt).join('')}</optgroup>`:''}${rest.length?`<optgroup label="Otras recetas">${rest.map(opt).join('')}</optgroup>`:''}</select>`;
}
function findMeal(diet,dayId,mealId){const day=diet.days.find(d=>d.id===dayId)||diet.days[0];return day.meals.find(m=>m.id===mealId);}
function warnIfExcluded(foodId){
  if(currentDiet&&excludedSet(getClient(currentDiet.clientId)).has(foodId))toast(`Atención: «${foodById(foodId)?.name||foodId}» está excluido en la ficha del cliente.`);
}
function confirmConflictsBeforeExport(diet){
  const conflicts=dietConflicts(diet);if(!conflicts.length)return true;
  return confirm(`Esta dieta contiene ${conflicts.length} ingrediente(s) excluido(s) en la ficha del cliente:\n\n${conflicts.map(c=>`· ${c.meal} · Alternativa ${c.option}: ${c.food}`).join('\n')}\n\n¿Exportar de todos modos?`);
}
function handleDietEditorChange(event){
  if(!currentDiet)return;const el=event.target;const role=el.dataset.role;const diet=currentDiet;const f=diet.fasting;
  if(role==='fasting-mode'){f.mode=el.value;if(FASTING[f.mode]?.h)f.end=fromMin(toMin(f.start)+FASTING[f.mode].h*60);saveState();renderDietEditor();return;}
  if(role==='fasting-start'){if(toMin(el.value)===null)return;f.start=el.value;if(FASTING[f.mode]?.h)f.end=fromMin(toMin(f.start)+FASTING[f.mode].h*60);saveState();renderDietEditor();return;}
  if(role==='fasting-end'){if(toMin(el.value)===null)return;f.end=el.value;const h=FASTING[f.mode]?.h;if(h&&((toMin(f.end)-toMin(f.start)+1440)%1440)!==h*60)f.mode='custom';saveState();renderDietEditor();return;}
  if(role==='fasting-notes'){f.notes=el.value.trim().slice(0,200);saveState();return;}
  if(role==='supp-add'){if(el.value){addSupplement(diet,el.value);saveState();renderDietEditor();}return;}
  if(role==='challenge'){diet.challenge=el.value;diet.updatedAt=new Date().toISOString();saveState();renderDietEditor();if(el.value!=='auto')toast('Reenvía el plan al cliente para que vea este reto.');return;}
  if(role==='supp-field'){
    const sp=diet.supplements[Number(el.dataset.i)];if(!sp)return;const k=el.dataset.field;
    if(k==='amount'){const v=el.value===''?null:Number(el.value);if(v!==null&&(!Number.isFinite(v)||v<0||v>5000)){toast('Cantidad entre 0 y 5000.');return;}sp.amount=v;if(sp.perKg){sp.perKg=null;toast('Cantidad fija: ya no se calcula por kg de peso.');}}
    else if(k==='perKg'){const v=el.value===''?null:Number(el.value);if(v!==null&&(!Number.isFinite(v)||v<=0||v>50)){toast('Por kg: entre 0 y 50.');return;}sp.perKg=v;syncSuppDoses(diet);}
    else sp[k]=el.value.trim().slice(0,k==='notes'?200:k==='timing'?140:90);
    saveState();renderDietEditor();return;
  }
  if(role==='free-field'){
    const fm=diet.freeMeals[Number(el.dataset.i)];if(!fm)return;const k=el.dataset.field;
    if(k==='kcal'){const v=el.value===''?null:Number(el.value);if(v!==null&&(!Number.isFinite(v)||v<0||v>5000)){toast('Las kcal deben estar entre 0 y 5000.');return;}fm.kcal=v;}
    else if(k==='times'){const v=Math.round(Number(el.value));fm.times=Math.min(7,Math.max(1,Number.isFinite(v)?v:1));}
    else fm[k]=el.value.trim().slice(0,k==='notes'?200:60);
    saveState();renderDietEditor();return;
  }
  const meal=findMeal(diet,el.dataset.day,el.dataset.meal);if(!meal)return;
  if(role==='meal-name'){const v=el.value.trim();if(v)meal.name=v.slice(0,40);saveState();renderDietEditor();return;}
  if(role==='meal-time'){meal.time=el.value;saveState();renderDietEditor();return;}
  if(role==='use-recipe'){
    const r=foodById(el.value);const oi=Number(el.dataset.option);const option=meal.options[oi];if(!r?.recipe||!option||!(r.kcal>0)){renderDietEditor();return;}
    const day=diet.days.find(x=>x.id===el.dataset.day)||diet.days[0];const target=(day.targets?.kcal||0)*meal.share;
    const ex=excludedSet(getClient(diet.clientId));const t=day.targets||{};
    const ro=recipeOption(r,{p:(t.protein||0)*meal.share,c:(t.carbs||0)*meal.share,f:(t.fat||0)*meal.share},meal,ex);
    const grams=ro.ingredients.find(i=>i.foodId===r.id)?.grams||0;const rw=rationWeight(r)||grams;
    const extras=ro.ingredients.filter(i=>i.foodId!==r.id).map(i=>{const f=foodById(i.foodId);return `${f.name} ${qtyText(f,i.grams)}`;});
    const conflict=(r.recipe.items||[]).some(it=>ex.has(it.foodId));
    if(!confirm(`Se sustituirán los alimentos de la alternativa ${oi+1} de «${meal.name}» por «${r.name}»: ${grams} g ≈ ${fmt1(grams/rw)} ración(es)${extras.length?` + ${extras.join(' + ')} para cuadrar las macros`:''} (objetivo ≈${fmt(target)} kcal).${conflict?'\n\n⚠ La receta lleva un alimento excluido en la ficha del cliente.':''}\n\nRevisa después las macros de la alternativa. ¿Continuar?`)){renderDietEditor();return;}
    option.ingredients=ro.ingredients;option.recipe=true;saveState();renderDietEditor();toast(`Receta añadida${extras.length?' con complemento':''}. Revisa las macros.`);return;
  }
  const option=meal.options[Number(el.dataset.option)];if(!option)return;
  const item=option.ingredients[Number(el.dataset.index)];if(!item)return;
  if(role==='ingredient-grams'){const amount=Number(el.value);if(!Number.isFinite(amount)||amount<0||amount>1000){toast('Introduce una cantidad entre 0 y 1000.');return;}item.grams=amount;}
  if(role==='ingredient-food'){const id=foodIdFromLabel(el.value);if(!id){toast('Elige un alimento de la lista que aparece al escribir.');renderDietEditor();return;}item.foodId=id;warnIfExcluded(id);}
  saveState();renderDietEditor();
}
function handleDietEditorClick(button){
  const diet=currentDiet;if(!diet)return;const action=button.dataset.action;
  if(action==='select-day'){currentDayId=button.dataset.day;renderDietEditor();return;}
  if(action==='free-add'){diet.freeMeals.push({id:uid(),name:'Comida libre',when:'',times:1,replaces:'',kcal:null,notes:''});saveState();renderDietEditor();return;}
  if(action==='free-remove'){diet.freeMeals.splice(Number(button.dataset.i),1);saveState();renderDietEditor();return;}
  if(action==='supp-remove'){diet.supplements.splice(Number(button.dataset.i),1);saveState();renderDietEditor();return;}
  if(action==='fasting-spread'){
    const f=diet.fasting;const a=toMin(f.start),b=toMin(f.end);if(a===null||b===null)return;const span=(b-a+1440)%1440;
    diet.days.forEach(d=>{const n=d.meals.length;d.meals.forEach((m,i)=>{m.time=fromMin(a+(n>1?Math.round(span*i/(n-1)/15)*15:0));});});
    saveState();renderDietEditor();toast('Horas repartidas dentro de la ventana. Ajústalas si lo necesitas.');return;
  }
  if(action==='save-diet'){saveState();toast('Cambios guardados.');return;}
  if(action==='reroll-diet'){rerollDiet(diet);return;}
  if(action==='adjust-diet'){openAdjustDiet(diet);return;}
  if(action==='reroll-meal'){rerollMeal(diet,button.dataset.day,button.dataset.meal);return;}
  if(action==='shopping-list'){openShoppingList(diet);return;}
  if(action==='copy-diet'){openCopyDiet(diet);return;}
  if(action==='eatout-guide'){openEatOutModal(getClient(diet.clientId));return;}
  if(action==='save-template'){saveTemplate(diet);return;}
  if(action==='print-diet'){if(confirmConflictsBeforeExport(diet))openPdfDocument(diet);return;}
  if(action==='share-diet'){openShareModal(diet);return;}
  if(action==='export-word'){if(confirmConflictsBeforeExport(diet))exportWord(diet);return;}
  const meal=findMeal(diet,button.dataset.day,button.dataset.meal);const oi=Number(button.dataset.option);if(!meal)return;
  if(action==='select-option'){meal.selected=oi;saveState();renderDietEditor();return;}
  if(action==='remove-ingredient'){meal.options[oi].ingredients.splice(Number(button.dataset.index),1);saveState();renderDietEditor();return;}
  if(action==='add-ingredient'){const input=$(`[data-role="add-food-select"][data-day="${button.dataset.day}"][data-meal="${meal.id}"][data-option="${oi}"]`);const id=foodIdFromLabel(input?.value);if(!id){toast('Escribe y elige un alimento de la lista.');return;}meal.options[oi].ingredients.push({foodId:id,grams:100});warnIfExcluded(id);saveState();renderDietEditor();return;}
}

function supplementsDocHtml(diet,mode){
  syncSuppDoses(diet);
  const list=(diet.supplements||[]).filter(sp=>sp.name);if(!list.length)return '';const esc=escapeHtml;
  const rows=list.map(sp=>`<tr><td>${esc(sp.name)}</td><td>${sp.amount!=null&&sp.amount!==''?`${fmt1(sp.amount)} ${esc(sp.unit||'')}`:'—'}</td><td>${esc(sp.timing||'')}</td><td>${esc(G?.DAYS[sp.days]||'')}</td><td>${esc(sp.notes||'')}</td></tr>`).join('');
  const table=`<table><thead><tr><th>Suplemento</th><th>Cantidad</th><th>Cuándo</th><th>Días</th><th>Indicaciones</th></tr></thead><tbody>${rows}</tbody></table>`;
  const note='<p class="small">Pauta orientativa de tu entrenador. Usa productos de calidad (en deportistas con controles antidopaje, con certificación de terceros) y consulta si tienes alguna condición de salud.</p>';
  return mode==='pdf'?`<section class="extra"><h2>Suplementación</h2>${table}${note}</section>`:`<h2>Suplementación</h2>${table}${note}`;
}
/* 1.29.0 · Informe mensual del cliente (PDF por impresión, fondo blanco). Solo con los datos registrados; las mediciones
   caseras se presentan como tendencia. Las fotos solo se incluyen si el entrenador lo marca (están en este equipo). */
function openReportModal(id){
  const c=getClient(id);if(!c)return;
  const html=`<div class="modal-form-grid"><label class="field"><span>Desde</span><input type="date" id="rep-from" value="${(()=>{const d=new Date();d.setDate(d.getDate()-29);return d.toISOString().slice(0,10);})()}"></label>
    <label class="field"><span>Hasta</span><input type="date" id="rep-to" value="${todayISO()}"></label>
    <label class="field full"><span>Tu valoración (sale en el informe)</span><textarea id="rep-note" rows="5" maxlength="1500" placeholder="Qué ha ido bien, qué ajustamos y el objetivo del próximo mes"></textarea><button type="button" class="btn btn-ghost" id="rep-suggest">✨ Proponer un texto con sus datos</button><small class="small-muted">Solo usa lo registrado. Revísalo y añade tu valoración antes de crear el informe.</small></label>
    <label class="checkbox-line full"><input type="checkbox" id="rep-photos"> Incluir fotos de progreso (primera y última del periodo, guardadas en este equipo). Son datos sensibles: compártelo solo con el cliente.</label></div>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="button" class="btn btn-primary" id="rep-go">Crear informe</button></div>`;
  openModal(`Informe mensual · ${c.name}`,html);
  $('#rep-suggest').addEventListener('click',()=>{const from=$('#rep-from').value,to=$('#rep-to').value;if(!from||!to||from>to){toast('Revisa las fechas.');return;}
    const t=$('#rep-note');if(t.value.trim()&&!confirm('¿Sustituir el texto que ya has escrito?'))return;t.value=reportSuggestion(c,from,to);t.focus();});
  $('#rep-go').addEventListener('click',async()=>{const from=$('#rep-from').value,to=$('#rep-to').value;if(!from||!to||from>to){toast('Revisa las fechas.');return;}
    const w=window.open('','_blank');if(!w){toast('El navegador ha bloqueado la ventana del informe. Permite las ventanas emergentes para esta página.');return;}
    w.document.write('<p style="font-family:sans-serif">Preparando el informe…</p>');
    let photos=[];if($('#rep-photos').checked&&window.JRPhotos){try{const all=(await JRPhotos.list(`client:${c.id}`)).filter(p=>p.date>=from&&p.date<=to).sort((a,b)=>a.date.localeCompare(b.date));
      const pick=all.length>1?[all[0],all.at(-1)]:all;photos=await Promise.all(pick.map(p=>new Promise(res=>{const r=new FileReader();r.onload=()=>res({date:p.date,pose:p.pose,src:r.result});r.onerror=()=>res(null);r.readAsDataURL(p.blob);}))).then(x=>x.filter(Boolean));}catch(e){photos=[];}}
    w.document.open();w.document.write(reportHtml(c,from,to,$('#rep-note').value.trim(),photos));w.document.close();
    setTimeout(()=>{try{w.focus();w.print();}catch(e){}},600);closeModal();});
}
function reportSuggestion(c,from,to){
  const name=firstName(c.name);const hist=sortedHistory(c).filter(h=>h.date>=from&&h.date<=to);const w=hist.filter(h=>typeof h.weight==='number');
  const days=Math.round((new Date(`${to}T12:00:00`)-new Date(`${from}T12:00:00`))/86400000)+1;const ad=adherencePct(c.adherence,days,to);
  const off=(c.offplan||[]).filter(x=>x.date>=from&&x.date<=to).length;const ck=hist.filter(h=>h.checkin);
  const avg=k=>{const v=ck.map(h=>Number(h.checkin[k])).filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;};
  const goal=c.goal==='loss'||c.phase?'loss':c.goal==='gain'?'gain':'keep';const out=[];
  out.push(`${name}, este es tu resumen del ${formatDate(from)} al ${formatDate(to)}.`);
  if(w.length>1){const d=w.at(-1).weight-w[0].weight;const good=goal==='loss'?d<0:goal==='gain'?d>0:Math.abs(d)<=1;
    out.push(`Peso: de ${fmt1(w[0].weight)} a ${fmt1(w.at(-1).weight)} kg (${signed1(d)} kg)${good?', en la línea de tu objetivo. ¡Buen trabajo!':', todavía no en la dirección que buscamos; lo vamos ajustando.'}`);}
  else out.push('Este mes tenemos pocos pesajes: intenta pesarte al menos una vez por semana, en ayunas y en las mismas condiciones.');
  const keys=Object.keys(MEASURES).filter(k=>hist.filter(h=>typeof entryMeasures(h)[k]==='number').length>1);
  if(keys.length){const ch=keys.map(k=>{const v=hist.map(h=>entryMeasures(h)[k]).filter(x=>typeof x==='number');return `${MEASURES[k].toLowerCase()} ${signed1(v.at(-1)-v[0])} cm`;});out.push(`Perímetros: ${ch.join(', ')}.`);}
  if(ad)out.push(ad.pct>=80?`Has marcado como hechas el ${ad.pct} % de las comidas: constancia de diez.`:ad.pct>=60?`Has marcado como hechas el ${ad.pct} % de las comidas: vamos bien, pero hay margen para ser más regular.`:`Has marcado como hechas el ${ad.pct} % de las comidas: el próximo mes el objetivo es seguir el plan con más regularidad.`);
  if(off)out.push(`Has registrado ${off} comida${off>1?'s':''} fuera del plan${off<=4?', algo normal; lo importante es retomar en la siguiente comida':'. Veamos juntos en qué momentos te cuesta más para adaptar el plan'}.`);
  const e=avg('e'),h=avg('h'),sl=avg('s');
  if(e!==null&&e<3)out.push('Tu energía ha estado baja algunos días: revisamos el reparto de hidratos alrededor de los entrenos y el descanso.');
  if(h!==null&&h>=4)out.push('Has notado bastante hambre: podemos ganar volumen con más verdura y proteína sin subir mucho las kcal.');
  if(sl!==null&&sl<3)out.push('El sueño puede mejorar: dormir bien ayuda tanto al rendimiento como al control del apetito.');
  out.push('Objetivo para el próximo mes: [escribe aquí el objetivo y los ajustes que hacemos].');
  return out.join('\n\n');
}
function reportSvg(points,unit){
  if(points.length<2)return '';const W=640,H=200,m={l:44,r:16,t:12,b:26};const xs=points.map(p=>p.t),ys=points.map(p=>p.v);
  const x0=Math.min(...xs),x1=Math.max(...xs),pad=Math.max(0.5,(Math.max(...ys)-Math.min(...ys))*0.15),y0=Math.min(...ys)-pad,y1=Math.max(...ys)+pad;
  const X=t=>m.l+(x1===x0?0.5:(t-x0)/(x1-x0))*(W-m.l-m.r),Y=v=>m.t+(1-(v-y0)/(y1-y0))*(H-m.t-m.b);
  const d=points.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');const lab=t=>new Date(t).toLocaleDateString('es-ES',{day:'numeric',month:'short'});
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Evolución"><line x1="${m.l}" y1="${H-m.b}" x2="${W-m.r}" y2="${H-m.b}" stroke="#bbb"/>${[y0+pad,(y0+y1)/2,y1-pad].map(v=>`<text x="${m.l-6}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#555">${fmt1(v)}</text><line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eee"/>`).join('')}
    <path d="${d}" fill="none" stroke="#6b3df0" stroke-width="2.5"/>${points.map(p=>`<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="3.5" fill="#6b3df0"/>`).join('')}
    <text x="${m.l}" y="${H-6}" font-size="11" fill="#555">${lab(x0)}</text><text x="${W-m.r}" y="${H-6}" font-size="11" fill="#555" text-anchor="end">${lab(x1)}</text><text x="${W-m.r}" y="${m.t+10}" font-size="11" fill="#555" text-anchor="end">${escapeHtml(unit)}</text></svg>`;
}
function reportHtml(c,from,to,note,photos){
  const esc=escapeHtml;const logo=window.JR_LOGO_SVG||'';const s=state.settings;const sign=signed1;
  const hist=sortedHistory(c).filter(h=>h.date>=from&&h.date<=to);const t=h=>new Date(`${h.date}T${h.time||'12:00'}`).getTime();
  const wpts=hist.filter(h=>typeof h.weight==='number').map(h=>({t:t(h),v:h.weight}));
  const keys=Object.keys(MEASURES).filter(k=>hist.some(h=>typeof entryMeasures(h)[k]==='number'));
  const meas=keys.map(k=>{const v=hist.map(h=>entryMeasures(h)[k]).filter(x=>typeof x==='number');return {k,label:MEASURES[k],first:v[0],last:v.at(-1),n:v.length};});
  const ck=hist.filter(h=>h.checkin);const avg=k=>{const v=ck.map(h=>Number(h.checkin[k])).filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;};
  const days=Math.round((new Date(`${to}T12:00:00`)-new Date(`${from}T12:00:00`))/86400000)+1;
  const ad=adherencePct(c.adherence,days,to);const off=(c.offplan||[]).filter(x=>x.date>=from&&x.date<=to);const sw=(c.swaps||[]).filter(x=>x.date>=from&&x.date<=to);
  const plan=state.diets.filter(d=>d.clientId===c.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  const ckRow=(k,l,fmtv)=>{const v=avg(k);return v===null?'':`<tr><td>${l}</td><td class="num">${fmtv(v)}</td></tr>`;};
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Informe · ${esc(c.name)}</title><style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:28px;max-width:820px}header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #6b3df0;padding-bottom:12px;margin-bottom:18px}
  header .logo{width:56px;height:56px;color:#6b3df0}h1{font-size:22px;margin:0}h2{font-size:15px;margin:22px 0 8px;color:#6b3df0;text-transform:uppercase;letter-spacing:.5px}
  .muted{color:#666;font-size:12px}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.kpis div{border:1px solid #ddd;border-radius:8px;padding:10px}.kpis span{display:block;font-size:11px;color:#666}.kpis strong{font-size:18px}
  table{width:100%;border-collapse:collapse;font-size:13px}td,th{border-bottom:1px solid #e5e5e5;padding:6px;text-align:left}.num{text-align:right}.note{white-space:pre-wrap;border-left:3px solid #6b3df0;padding:8px 12px;background:#f7f5ff}
  .photos{display:flex;gap:12px}.photos figure{margin:0;flex:1}.photos img{width:100%;border-radius:8px}.photos figcaption{font-size:11px;color:#666;text-align:center}
  .btn{margin:16px 0;padding:8px 14px}@media print{.btn{display:none}body{margin:12mm}}</style></head><body>
  <button class="btn" onclick="window.print()">Guardar como PDF / imprimir</button>
  <header><div class="logo">${logo}</div><div><h1>Informe de progreso · ${esc(c.name)}</h1><div class="muted">${esc(s.coachName||'')} · del ${formatDate(from)} al ${formatDate(to)}</div></div></header>
  <div class="kpis"><div><span>Peso</span><strong>${wpts.length?`${fmt1(wpts.at(-1).v)} kg`:'—'}</strong>${wpts.length>1?`<span>${sign(wpts.at(-1).v-wpts[0].v)} kg en el periodo</span>`:''}</div>
    <div><span>Registros</span><strong>${hist.length}</strong></div>
    <div><span>Comidas hechas</span><strong>${ad?`${ad.pct} %`:'—'}</strong>${ad?`<span>${ad.days} día(s) marcados</span>`:''}</div>
    <div><span>Fuera del plan</span><strong>${off.length}</strong></div></div>
  ${wpts.length>1?`<h2>Evolución del peso</h2>${reportSvg(wpts,'kg')}`:''}
  ${meas.length?`<h2>Perímetros</h2><table><thead><tr><th>Medida</th><th class="num">Inicio</th><th class="num">Final</th><th class="num">Cambio</th></tr></thead><tbody>${meas.map(m=>`<tr><td>${esc(m.label)}</td><td class="num">${fmt1(m.first)} cm</td><td class="num">${fmt1(m.last)} cm</td><td class="num">${m.n>1?`${sign(m.last-m.first)} cm`:'—'}</td></tr>`).join('')}</tbody></table>`:''}
  ${ck.length?`<h2>Cómo se ha sentido (media de ${ck.length} check-in)</h2><table><tbody>${ckRow('e','Energía (1-5)',v=>fmt1(v))}${ckRow('h','Hambre (1-5)',v=>fmt1(v))}${ckRow('s','Sueño (1-5)',v=>fmt1(v))}${ckRow('c','Seguimiento del plan',v=>`${fmt(CHECKIN_PCT[Math.round(v)]||0)} % aprox.`)}</tbody></table>`:''}
  ${sw.length?`<h2>Cambios de alimento</h2><table><tbody>${sw.map(x=>`<tr><td>${formatDate(x.date)}</td><td>${esc(x.from)} → ${esc(x.to)} (${fmt(x.tq)} ${x.u})</td></tr>`).join('')}</tbody></table>`:''}
  ${plan?`<h2>Plan actual</h2><p>${esc(plan.name)} · ≈ ${fmt(plan.days?.[0]?.targets?.kcal||0)} kcal/día</p>`:''}
  ${photos.length?`<h2>Fotos de progreso</h2><div class="photos">${photos.map(p=>`<figure><img src="${p.src}" alt=""><figcaption>${formatDate(p.date)}</figcaption></figure>`).join('')}</div>`:''}
  ${note?`<h2>Valoración de tu entrenador</h2><div class="note">${esc(note)}</div>`:''}
  <p class="muted" style="margin-top:24px">Datos registrados por el cliente y el entrenador. Las mediciones caseras deben interpretarse como tendencia, no como valores exactos. Informe orientativo, no sustituye una valoración clínica.</p>
  </body></html>`;
}
/* 1.33.0 · Guía para comer fuera (la misma que ve el cliente en su página, botón «🍽 Comer fuera»). Se puede copiar
   un apartado para mandarlo por WhatsApp. */
function eatOutText(id,client){
  const G=window.JR_EATING_OUT;if(!G)return '';const hi=client?`Hola ${firstName(client.name)} 👋 `:'';
  if(id==='general')return `${hi}Para comer fuera sin salirte del plan:\n${G.general.map(t=>`• ${t}`).join('\n')}\n\nRaciones con la mano (orientativo):\n${G.hand.map(([a,b])=>`• ${a}: ${b}`).join('\n')}`;
  const p=G.places.find(x=>x.id===id);if(!p)return '';
  return `${hi}${p.icon} ${p.name}\n\n✅ Mejor elige:\n${p.best.map(t=>`• ${t}`).join('\n')}\n\n⚠️ Con moderación:\n${p.limit.map(t=>`• ${t}`).join('\n')}\n\n💡 ${p.tip}\n\n(Lo tienes también en tu plan, botón «🍽 Comer fuera».)`;
}
function openEatOutModal(client){
  const G=window.JR_EATING_OUT;if(!G){toast('Guía no disponible.');return;}
  const html=`<p class="small-muted">La misma guía que ve ${client?escapeHtml(firstName(client.name)):'el cliente'} en su página (botón «🍽 Comer fuera»). Elige un sitio para verlo o copiarlo y mandarlo por WhatsApp.</p>
    <label class="field"><span>¿Dónde va a comer?</span><select id="eo-place"><option value="general">📋 Consejos generales</option>${G.places.map(p=>`<option value="${p.id}">${p.icon} ${escapeHtml(p.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Texto</span><textarea id="eo-text" rows="14" readonly></textarea></label>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button><button type="button" class="btn btn-secondary" id="eo-copy">Copiar</button><button type="button" class="btn btn-primary" id="eo-wa">Enviar por WhatsApp</button></div>`;
  openModal('🍽 Comer fuera',html);
  const draw=()=>{$('#eo-text').value=eatOutText($('#eo-place').value,client);};$('#eo-place').addEventListener('change',draw);draw();
  $('#eo-copy').addEventListener('click',()=>copyText($('#eo-text').value,$('#eo-text'),'Texto copiado.'));
  $('#eo-wa').addEventListener('click',()=>{const phone=String(client?.phone||'').replace(/\D/g,'');window.open(`https://wa.me/${phone}?text=${encodeURIComponent($('#eo-text').value)}`,'_blank','noopener');});
}
/* 1.29.0 · Copiar un plan a otro cliente: las cantidades se escalan con la relación entre el gasto estimado
   (Mifflin-St Jeor × actividad) de ambos, manteniendo el mismo ajuste del plan original. Es un punto de partida:
   la proteína no se recalcula por kg y los alimentos excluidos del nuevo cliente se avisan (no se cambian solos). */
const tdeeOf=c=>{const w=Number(c?.weight),h=Number(c?.height),a=Number(c?.age);if(!(w>0&&h>0&&a>0))return null;return (10*w+6.25*h-5*a+(c.sex==='female'?-161:5))*(Number(c.activity)||1.2);};
function openCopyDiet(diet){
  const src=getClient(diet.clientId);const others=state.clients.filter(c=>c.id!==diet.clientId);
  if(!others.length){toast('No tienes otros clientes a los que copiar el plan.');return;}
  const html=`<p class="small-muted">Se crea un plan nuevo para el cliente elegido con las mismas comidas y las cantidades escaladas a su gasto estimado. Revísalo antes de enviarlo: la proteína no se recalcula por kg de peso y, si lleva algún alimento excluido para esa persona, te avisaré.</p>
    <label class="field"><span>Copiar a</span><select id="copy-target">${others.map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select></label>
    <div id="copy-preview" class="import-preview"></div>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="button" class="btn btn-primary" id="copy-go">Copiar plan</button></div>`;
  openModal(`Copiar «${diet.name}»`,html);
  const ratioFor=t=>{const a=tdeeOf(src),b=tdeeOf(t);return a&&b?b/a:1;};
  const prev=()=>{const t=getClient($('#copy-target').value);const r=ratioFor(t);const k=Number(diet.days[0]?.targets?.kcal)||0;
    $('#copy-preview').innerHTML=`<div class="import-card"><strong>${escapeHtml(t.name)}</strong><span>${tdeeOf(src)&&tdeeOf(t)?`Cantidades × ${fmt1(r)} · ≈ ${fmt(k*r)} kcal/día (el original ≈ ${fmt(k)} kcal)`:'Falta peso, altura o edad en alguna ficha: se copia con las mismas cantidades.'}</span></div>`;};
  $('#copy-target').addEventListener('change',prev);prev();
  $('#copy-go').addEventListener('click',()=>{const t=getClient($('#copy-target').value);if(!t)return;const r=ratioFor(t);
    const sc=g=>{const v=Number(g)*r;return v>=20?Math.round(v/5)*5:Math.round(v*10)/10;};
    const copy=JSON.parse(JSON.stringify(diet));const now=new Date().toISOString();
    Object.assign(copy,{id:uid(),clientId:t.id,name:`${diet.name} (copia)`,createdAt:now,updatedAt:now,copiedFrom:diet.id});delete copy._f;
    copy.days.forEach(d=>{if(d.targets)['kcal','protein','carbs','fat'].forEach(k=>{if(Number.isFinite(Number(d.targets[k])))d.targets[k]=Math.round(Number(d.targets[k])*r);});
      d.meals.forEach(m=>m.options.forEach(o=>o.ingredients.forEach(i=>{i.grams=sc(i.grams);})));});
    if(copy.targets)['kcal','protein','carbs','fat'].forEach(k=>{if(Number.isFinite(Number(copy.targets[k])))copy.targets[k]=Math.round(Number(copy.targets[k])*r);});
    state.diets.push(copy);saveState();closeModal();
    const conf=dietConflicts(copy);
    refreshPlannerClientSelect(t.id);openDiet(copy.id);
    if(conf.length)alert(`Atención: el plan copiado lleva ${conf.length} alimento(s) excluido(s) para ${t.name} (alergias, intolerancias o «no le gusta»):\n\n${conf.slice(0,12).map(c=>`· ${c.meal} (alt. ${c.option}): ${c.food}`).join('\n')}${conf.length>12?'\n…':''}\n\nCámbialos antes de enviárselo.`);
    else toast(`Plan copiado para ${t.name}. Revísalo antes de enviarlo.`);
  });
}
/* Lista de la compra (1.20.0): por defecto reparte las alternativas de cada comida a lo largo de los días
   (día 1 la elegida, día 2 la siguiente…), como las va rotando el cliente; también se puede limitar a la elegida.
   counts = {idDelDía: nº de días}. Las recetas se desglosan en ingredientes. */
const COOKED_RE=/cocinad|cocid|asad|hervid|a la plancha|al horno|escurrid/i;
/* 1.28.0 · Comidas libres: la comida a la que sustituyen se compra menos veces. Se descuentan x veces por cada 7 días
   de lista, empezando por los últimos días (fin de semana / descanso). Función pura, igual en cliente.js. */
function shopFreeSkips(days,free){
  const total=days.reduce((a,d)=>a+d.times,0);const skip=days.map(()=>({}));
  (free||[]).forEach(fm=>{if(!fm.r||!(fm.x>0))return;let left=Math.round(fm.x*total/7);
    for(let i=days.length-1;i>=0&&left>0;i--){if(!days[i].meals.includes(fm.r))continue;const cur=skip[i][fm.r]||0;const take=Math.min(left,days[i].times-cur);if(take>0){skip[i][fm.r]=cur+take;left-=take;}}});
  return skip;
}
function shopFreeList(diet){return (diet.freeMeals||[]).map(fm=>({r:diet.days[0]?.meals.find(m=>m.id===fm.replaces)?.name||'',x:Math.min(7,Math.max(1,Math.round(Number(fm.times))||1)),n:fm.name||'Comida libre'})).filter(f=>f.r);}
function shoppingTotals(diet,counts,rotate=true,useFree=false){
  const totals=new Map();
  const addFood=(f,amount)=>{if(!f||!(amount>0))return;const cur=totals.get(f.id)||{food:f,amount:0};cur.amount+=amount;totals.set(f.id,cur);};
  const skips=useFree?shopFreeSkips(diet.days.map(d=>({times:Math.max(0,Math.round(Number(counts[d.id])||0)),meals:d.meals.map(m=>m.name)})),shopFreeList(diet)):[];
  diet.days.forEach((day,di)=>{
    const times=Math.max(0,Math.round(Number(counts[day.id])||0));
    day.meals.forEach(m=>{const opts=(m.options||[]).filter(o=>o&&(o.ingredients||[]).length);if(!opts.length)return;
      const sel=Math.min(Math.max(Number(m.selected)||0,0),m.options.length-1);const start=Math.max(0,opts.indexOf(m.options[sel]));
      const n=Math.max(0,times-((skips[di]||{})[m.name]||0));
      for(let k=0;k<n;k++){const o=opts[rotate?(start+k)%opts.length:start];
        o.ingredients.forEach(ing=>{const f=foodById(ing.foodId);if(!f)return;
          if(f.recipe){const base=f.recipe.finalWeight||(f.recipe.items||[]).reduce((a,x)=>a+(Number(x.grams)||0),0)||ing.grams;const r=ing.grams/base;(f.recipe.items||[]).forEach(it=>addFood(foodById(it.foodId),it.grams*r));}
          else addFood(f,Number(ing.grams));});}
    });
  });
  return [...totals.values()];
}
const fmtAmount = (v,unit) => v>=1000?`${fmt1(v/1000)} ${unit==='ml'?'L':'kg'}`:`${fmt(v)} ${unit}`;
function openShoppingList(diet){
  syncSuppDoses(diet);
  const wk=!!diet.week;const two=!wk&&diet.days.some(d=>dayKind(d)==='train');
  const free=shopFreeList(diet);const sups=(diet.supplements||[]).filter(x=>x.name);
  // 1.28.0: en la semana completa se elige el nº de semanas (como en la página del cliente); de la 2.ª en adelante rota las alternativas.
  const dayInputs=wk?`<label class="field"><span>¿Cuántas semanas? (máx. 4)</span><input type="number" id="shop-weeks" min="1" max="4" step="1" value="1" inputmode="numeric"></label>${diet.days.map(d=>`<input type="hidden" class="shop-days" data-day="${escapeHtml(d.id)}" value="1">`).join('')}`:two?`<label class="field"><span>Días de entreno</span><input type="number" class="shop-days" data-day="train" min="0" max="14" step="1" value="4" inputmode="numeric"></label>
      <label class="field"><span>Días de descanso</span><input type="number" class="shop-days" data-day="rest" min="0" max="14" step="1" value="3" inputmode="numeric"></label>`
    :`<label class="field"><span>¿Para cuántos días?</span><input type="number" class="shop-days" data-day="${escapeHtml(diet.days[0]?.id||'all')}" min="1" max="14" step="1" value="7" inputmode="numeric"></label>`;
  const html=`<div class="form-grid three-col shop-controls">${dayInputs}
      <label class="field"><span>Ordenar por</span><select id="shop-order"><option value="aisle">Pasillo del súper</option><option value="type">Tipo de alimento</option></select></label>
      <label class="field"><span>Alternativas</span><select id="shop-mode"><option value="rotate">Ir rotando todas (A, B, C…)</option><option value="selected">Solo la elegida de cada comida</option></select></label>
      ${free.length?`<label class="checkbox-line full"><input type="checkbox" id="shop-free" checked> Descontar las comidas libres (${free.map(f=>`${escapeHtml(f.n)}: ${f.x}/semana en lugar de «${escapeHtml(f.r)}»`).join(' · ')})</label>`:''}</div>
    <div id="shop-list" class="shop-list"></div>
    <p class="small-muted">Toca un producto para tacharlo mientras compras. «Ir rotando» suma un día de cada alternativa por turnos, empezando por la elegida. Las recetas van desglosadas en ingredientes. Las cantidades están en el estado que indica cada alimento: lo marcado como <strong>cocinado</strong> pesa distinto en crudo, así que compra en crudo según el producto. Redondea a envases.</p>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button><button type="button" class="btn btn-primary" id="shop-copy">Copiar lista</button></div>`;
  openModal(`Lista de la compra · ${diet.name}`,html,{wide:true});
  let text='';
  const draw=()=>{
    if(wk){const w=Math.min(4,Math.max(1,Math.round(Number($('#shop-weeks').value)||1)));document.querySelectorAll('.shop-days').forEach(i=>{i.value=String(w);});}
    const counts={};document.querySelectorAll('.shop-days').forEach(i=>{counts[i.dataset.day]=Math.min(14,Math.max(0,Math.round(Number(i.value)||0)));});
    const total=Object.values(counts).reduce((a,b)=>a+b,0);const rotate=$('#shop-mode').value==='rotate';const useFree=!!$('#shop-free')?.checked;
    const items=shoppingTotals(diet,counts,rotate,useFree);
    // 1.30.0: por pasillo del súper (base-jr.js) o por tipo de alimento.
    const aisle=$('#shop-order').value==='aisle'&&typeof window.JR_SHOP_SECTION==='function';try{localStorage.setItem('jr-shop-order',$('#shop-order').value);}catch(e){}
    const groups=aisle?JR_SHOP_SECTIONS.map((_,i)=>i):['protein','carb','fat','fruitveg','other'];
    const groupOf=x=>aisle?JR_SHOP_SECTION(x.food.name,x.food.category):(x.food.category||'other');const gName=g=>aisle?JR_SHOP_SECTIONS[g]:categoryName(g);
    text=`Lista de la compra · ${diet.name} · ${total} ${total===1?'día':'días'}${two?` (${counts.train} de entreno y ${counts.rest} de descanso)`:''}\n`;
    const amt=x=>{const ps=portionSpec(x.food);const pt=ps&&(Number(ps[3])||ps[2]>=50)?portionText(x.food,x.amount):'';const raw=x.food.yieldPer100>0?Math.round(x.amount*100/x.food.yieldPer100/5)*5:0;
      return `${fmtAmount(x.amount,x.food.unit==='ml'?'ml':'g')}${pt?` (${pt})`:''}${raw>0?` · ≈ ${fmtAmount(raw,'g')} en crudo`:''}`;};
    // 1.29.0: coste aproximado con el precio por kg/L que pone el entrenador (solo lo ve él).
    const cost=x=>x.food.price>0?x.amount/1000*x.food.price*(x.food.yieldPer100>0?100/x.food.yieldPer100:1):null;
    const priced=items.filter(x=>cost(x)!==null);const totalCost=priced.reduce((a,x)=>a+cost(x),0);
    const eur=n=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n);
    $('#shop-list').innerHTML=groups.map(g=>{const list=items.filter(x=>groupOf(x)===g).sort((a,b)=>a.food.name.localeCompare(b.food.name,'es'));if(!list.length)return '';
      text+=`\n${gName(g)}\n`+list.map(x=>`- ${foodDisplayName(x.food)}: ${amt(x)}${COOKED_RE.test(x.food.name)?(/escurrid/i.test(x.food.name)?' [peso escurrido]':' [peso cocinado]'):''}`).join('\n')+'\n';
      return `<div class="shop-group"><h3>${escapeHtml(gName(g))}</h3><ul>${list.map(x=>`<li tabindex="0" role="checkbox" aria-checked="false"><span>${escapeHtml(foodDisplayName(x.food))}${cost(x)!==null?` <small class="small-muted">${eur(cost(x))}</small>`:''}${COOKED_RE.test(x.food.name)?` <em class="shop-tag">${/escurrid/i.test(x.food.name)?'escurrido':'cocinado'}</em>`:''}</span><strong>${escapeHtml(amt(x))}</strong></li>`).join('')}</ul></div>`;}).join('')||'<p class="small-muted">No hay nada que comprar con esos días.</p>';
    // 1.28.0: suplementos del plan (dosis por toma; no se calcula el envase).
    if(sups.length){const line=x=>`${x.amount!=null&&x.amount!==''?`${fmt1(Number(x.amount))} ${x.unit||''} por toma`:'según pauta'}${G?.DAYS?.[x.days]?` · ${G.DAYS[x.days]}`:''}`;
      text+=`\nSuplementos (comprueba lo que te queda)\n`+sups.map(x=>`- ${x.name}: ${line(x)}`).join('\n')+'\n';
      $('#shop-list').insertAdjacentHTML('beforeend',`<div class="shop-group"><h3>Suplementos <small class="small-muted">(comprueba lo que te queda)</small></h3><ul>${sups.map(x=>`<li tabindex="0" role="checkbox" aria-checked="false"><span>${escapeHtml(x.name)}</span><strong>${escapeHtml(line(x))}</strong></li>`).join('')}</ul></div>`);}
    $('#shop-list').insertAdjacentHTML('afterbegin',`<div class="shop-cost">${priced.length?`💶 Coste aproximado: <strong>${eur(totalCost)}</strong> <span class="small-muted">(${priced.length} de ${items.length} productos con precio${priced.length<items.length?'; añade el precio en «Alimentos» para afinarlo':''})</span>`:'<span class="small-muted">💶 Para ver el coste aproximado, añade el precio por kg o litro de los alimentos en «Alimentos» (solo lo ves tú).</span>'}</div>`);
    if(useFree)text+=`\n(Descontadas las comidas libres: ${free.map(f=>`${f.n} ${f.x}/semana`).join(', ')})\n`;
  };
  document.querySelectorAll('.shop-days').forEach(i=>i.addEventListener('input',draw));$('#shop-mode').addEventListener('change',draw);$('#shop-order').addEventListener('change',draw);try{const o=localStorage.getItem('jr-shop-order');if(o)$('#shop-order').value=o;}catch(e){}$('#shop-weeks')?.addEventListener('input',draw);$('#shop-free')?.addEventListener('change',draw);
  const tick=li=>{const on=li.classList.toggle('done');li.setAttribute('aria-checked',String(on));};
  $('#shop-list').addEventListener('click',e=>{const li=e.target.closest('li');if(li)tick(li);});
  $('#shop-list').addEventListener('keydown',e=>{const li=e.target.closest('li');if(li&&(e.key===' '||e.key==='Enter')){e.preventDefault();tick(li);}});
  $('#shop-copy').addEventListener('click',()=>copyText(text,null));
  draw();
}
/* Regenera los alimentos del plan con una semilla nueva (misma estructura y objetivos). */
function structureFromDiet(diet){
  const day=[...diet.days].sort((a,b)=>b.meals.length-a.meals.length)[0];
  return day.meals.map(m=>({name:m.name,type:m.type,share:Math.round(m.share*1000)/10,time:m.time||''}));
}
/* 1.37.0 · Modificar un plan sin rehacerlo. «Ajustar plan»: días de entreno (plan semanal) y kcal (mantener, recalcular
   con la ficha actual o subir/bajar un %). Se mantienen platos, opciones, horas, ayuno, comidas libres, suplementos y
   lo que el cliente haya elegido; las cantidades de cada día se escalan en proporción a sus kcal nuevas (proteína,
   hidratos y grasa bajan o suben en la misma proporción: revísalo en los totales). «🎲 Otra» cambia solo una comida. */
function adjustTargetsFor(diet,client,mode,pct){
  const m=diet.macro||{};const cur={};diet.days.forEach(d=>{const k=dayKind(d);if(!cur[k])cur[k]=d.targets;});
  const p=Number(m.protein)||1.8,fv=m.fatValue,fm=m.fatMode;const adj=Number.isFinite(Number(m.adjust))?Number(m.adjust):(GOALS[client.goal]?.adjustment??0);
  const restAdj=Number.isFinite(Number(m.rest))&&m.rest!==null?Number(m.rest):adj-10;
  const calc={train:calculateTargets(client,adj,p,fv,fm),rest:calculateTargets(client,restAdj,p,fv,fm),all:calculateTargets(client,adj,p,fv,fm)};
  const out={};
  ['train','rest','all'].forEach(k=>{
    let t;
    if(mode==='recalc')t=calc[k];
    else if(cur[k])t={...cur[k]};
    else{const ref=cur.train||cur.all||cur.rest;const refK=cur.train?'train':cur.all?'all':'rest';const r=ref&&calc[refK].kcal?ref.kcal/calc[refK].kcal:1;t={...calc[k]};['kcal','protein','fat','carbs'].forEach(x=>t[x]=round(t[x]*r));}
    if(mode==='pct'&&pct){const f=1+pct/100;['kcal','carbs','fat'].forEach(x=>t[x]=round(t[x]*f));t.protein=round(t.protein*f);}
    out[k]=t;});
  return out;
}
function scaleDay(day,factor){
  if(!(factor>0)||Math.abs(factor-1)<0.005)return;
  day.meals.forEach(m=>m.options.forEach(o=>o.ingredients.forEach(i=>{const f=foodById(i.foodId);const g=Number(i.grams)*factor;i.grams=f?roundQty(f,g):round(g);})));
}
function openAdjustDiet(diet){
  const client=getClient(diet.clientId);if(!client){toast('La ficha del cliente de este plan ya no existe.');return;}
  const week=diet.days.length===7&&diet.days.every(d=>d.kind);
  const html=`<p class="small-muted">Cambia el plan sin rehacerlo: se mantienen los platos, las opciones, las horas, el ayuno, las comidas libres, los suplementos y lo que el cliente haya elegido en su móvil. Las cantidades se ajustan en proporción a las kcal nuevas de cada día.</p>
    ${week?`<fieldset class="field"><legend>Días de entreno</legend><div class="wk-row">${diet.days.map((d,k)=>`<label class="wk-chip"><input type="checkbox" class="adj-train" value="${k}" ${dayKind(d)==='train'?'checked':''}><span>${WEEK_NAMES[k].slice(0,3)}</span></label>`).join('')}</div><small class="small-muted">Un día que pasa a descanso baja a las kcal de descanso, y al revés.</small></fieldset>`:''}
    <label class="field"><span>Kcal</span><select id="adj-mode"><option value="keep">Mantener las de ahora</option><option value="pct">Subir o bajar un porcentaje</option><option value="recalc">Recalcular con su ficha de hoy (peso ${fmt1(client.weight)} kg)</option></select></label>
    <label class="field hidden" id="adj-pct-f"><span>Cambio (%)</span><input id="adj-pct" type="number" min="-30" max="30" step="1" value="-10" inputmode="numeric"><small class="small-muted">Por ejemplo, −10 si le está resultando demasiada comida.</small></label>
    <div id="adj-preview" class="small-muted"></div>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="button" class="btn btn-primary" id="adj-apply">Aplicar cambios</button></div>`;
  openModal('✏️ Ajustar plan',html);
  const read=()=>({mode:$('#adj-mode').value,pct:Math.max(-30,Math.min(30,Number($('#adj-pct').value)||0)),train:week?[...document.querySelectorAll('.adj-train:checked')].map(x=>Number(x.value)):null});
  const preview=()=>{const r=read();$('#adj-pct-f').classList.toggle('hidden',r.mode!=='pct');const T=adjustTargetsFor(diet,client,r.mode,r.pct);
    const rows=diet.days.map((d,k)=>{const kind=week?(r.train.includes(k)?'train':'rest'):dayKind(d);const now=Number(d.targets?.kcal)||0;const nw=T[kind]?.kcal||now;return {l:week?WEEK_NAMES[k].slice(0,3):(d.label||'Plan'),kind,now,nw};});
    $('#adj-preview').innerHTML=`<table class="adj-table"><thead><tr><th></th><th>Ahora</th><th>Después</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${escapeHtml(x.l)}${week?` · ${x.kind==='train'?'entreno':'descanso'}`:''}</td><td>${fmt(x.now)} kcal</td><td><strong>${fmt(x.nw)} kcal</strong>${x.now?` <small>(${x.nw-x.now>=0?'+':''}${fmt(x.nw-x.now)})</small>`:''}</td></tr>`).join('')}</tbody></table>`;};
  ['#adj-mode','#adj-pct'].forEach(q=>$(q).addEventListener('input',preview));document.querySelectorAll('.adj-train').forEach(x=>x.addEventListener('change',preview));preview();
  $('#adj-apply').addEventListener('click',()=>{const r=read();
    if(week&&r.train.length>=6&&!confirm(`Has marcado ${r.train.length} días de entreno. ¿Es correcto?`))return;
    const T=adjustTargetsFor(diet,client,r.mode,r.pct);
    diet.days.forEach((d,k)=>{const kind=week?(r.train.includes(k)?'train':'rest'):dayKind(d);const nt=T[kind];if(!nt)return;const old=Number(d.targets?.kcal)||0;
      if(week){d.kind=kind;d.label=`${WEEK_NAMES[k]} · ${kind==='train'?'entreno':'descanso'}`;}
      d.targets={...d.targets,...nt};if(old>0)scaleDay(d,nt.kcal/old);});
    if(week){diet.week={...(diet.week||{}),train:[...r.train]};client.trainDays=[...r.train];client.updatedAt=new Date().toISOString();}
    diet.targets={...diet.days[0].targets};diet.updatedAt=new Date().toISOString();diet.adjustedAt=diet.updatedAt;
    saveState();closeModal();renderDietEditor();renderDashboard?.();
    toast('Plan ajustado. Revisa los totales y reenvíaselo (o «Actualizar enlace»): sus opciones elegidas se mantienen.');});
}
function rerollMeal(diet,dayId,mealId){
  const client=getClient(diet.clientId);if(!client){toast('La ficha del cliente de este plan ya no existe.');return;}
  const di=diet.days.findIndex(d=>d.id===dayId);const day=diet.days[di];const mi=day?day.meals.findIndex(m=>m.id===mealId):-1;if(mi<0)return;
  if(!confirm(`Se cambiarán los platos de «${day.meals[mi].name}»${diet.days.length>1?` del ${day.label||'día'}`:''}. El resto del plan no cambia. ¿Continuar?`))return;
  const avoid=new Set(day.meals[mi].options.map(o=>o.dish).filter(Boolean));
  const nd=makeDiet(client,{name:diet.name,notes:diet.notes,goal:diet.goal,structure:diet.plan?.structure||structureFromDiet(diet),
    days:[{id:day.id,...(day.kind?{kind:day.kind}:{}),label:day.label,targets:day.targets}],macro:diet.macro,quick:!!diet.plan?.quick,useRecipes:!!diet.plan?.useRecipes,avoidDishes:avoid,avoidRecipes:new Set()});
  const nm=nd.days[0]?.meals[mi];if(!nm){toast('No se ha podido generar otra opción.');return;}
  const m=day.meals[mi];m.options=nm.options;m.selected=0;diet.updatedAt=new Date().toISOString();
  saveState();renderDietEditor();toast(`«${m.name}» cambiada. Revisa y reenvía el plan.`);
}
function rerollDiet(diet){
  const client=getClient(diet.clientId);if(!client){toast('La ficha del cliente de este plan ya no existe.');return;}
  if(!confirm('Se cambiarán los alimentos de todas las comidas por otras combinaciones (se pierden los cambios manuales en los alimentos). Se mantienen objetivos, comidas, horas, ayuno, comidas libres y suplementos. ¿Continuar?'))return;
  const oldIds=diet.days[0].meals.map(m=>m.id);
  const nd=makeDiet(client,{name:diet.name,notes:diet.notes,goal:diet.goal,structure:diet.plan?.structure||structureFromDiet(diet),
    days:diet.days.map(d=>({id:d.id,...(d.kind?{kind:d.kind}:{}),label:d.label,targets:d.targets})),week:diet.week||null,macro:diet.macro,quick:!!diet.plan?.quick,useRecipes:!!diet.plan?.useRecipes,
    // Nuevas variantes: evita los platos de este plan y del anterior del cliente.
    ...(()=>{const a=planHistoryAvoid(client.id,null,2);diet.days.forEach(day=>day.meals.forEach(m=>m.options.forEach(o=>{if(o.dish)a.avoidDishes.add(o.dish);})));return {avoidDishes:a.avoidDishes,avoidRecipes:a.avoidRecipes};})()});
  const newIds=nd.days[0].meals.map(m=>m.id);
  diet.freeMeals.forEach(fm=>{const k=oldIds.indexOf(fm.replaces);fm.replaces=k>=0&&newIds[k]?newIds[k]:'';});
  diet.days=nd.days;if(nd.week)diet.week=nd.week;diet.warnings=nd.warnings;diet.seed=nd.seed;diet.plan=nd.plan;
  saveState();renderDietEditor();toast('Nuevas variantes generadas. Revisa el plan antes de enviarlo.');
}
/* Recetas propias usadas en la dieta (para anexarlas al PDF, Word y enlace). */
/* Recetas usadas en la dieta, con sus ingredientes escalados a la cantidad del plan. */
function recipeUses(diet){
  const map=new Map();
  diet.days.forEach(d=>d.meals.forEach(m=>m.options.forEach((o,oi)=>o.ingredients.forEach(i=>{
    const f=foodById(i.foodId);if(!f?.recipe)return;const key=`${f.id}|${round(i.grams)}`;
    if(!map.has(key))map.set(key,{recipe:f,grams:Number(i.grams),where:[]});
    map.get(key).where.push(`${d.label?`${d.label.replace('Día de ','')} · `:''}${m.name} (alternativa ${oi+1})`);
  }))));
  return [...map.values()].map(u=>{
    const r=u.recipe.recipe;const base=r.finalWeight||(r.items||[]).reduce((a,x)=>a+(Number(x.grams)||0),0)||u.grams;const factor=u.grams/base;
    return {...u,factor,cooked:!!r.finalWeight,rations:u.grams/(rationWeight(u.recipe)||u.grams),steps:r.notes||'',
      items:(r.items||[]).map(it=>{const f=foodById(it.foodId);return f?{name:foodDisplayName(f),amount:it.grams*factor,unit:f.unit==='ml'?'ml':'g'}:null;}).filter(Boolean)};
  });
}
const usedRecipes = diet => [...new Set(recipeUses(diet).map(u=>u.recipe))];
const fmtQty = v => v<10?fmt1(v):fmt(v);
function recipesDocHtml(diet,mode){
  const uses=recipeUses(diet);if(!uses.length)return '';const esc=escapeHtml;
  const intro='<p class="small">Cuando en el plan aparece una receta, su cantidad corresponde a estos ingredientes. Pésalos en crudo antes de cocinar.</p>';
  const body=uses.map(u=>`<div class="recipe"><h3>${esc(u.recipe.name)} · ${fmt(u.grams)} g${u.cooked?' (peso ya cocinado)':''} ≈ ${fmt1(u.rations)} ración(es)</h3><p class="small">En: ${esc(u.where.join(' · '))}</p><ul>${u.items.map(i=>`<li>${esc(i.name)}: <strong>${fmtQty(i.amount)} ${i.unit}</strong></li>`).join('')}</ul>${u.steps?`<p>${esc(u.steps).replace(/\n/g,'<br>')}</p>`:''}</div>`).join('');
  return mode==='pdf'?`<section class="extra"><h2>Recetas</h2>${intro}${body}</section>`:`<h2>Recetas</h2>${intro}${body}`;
}
function exportWord(diet){
  const client=getClient(diet.clientId);const esc=escapeHtml;
  const optionTable=option=>{const total=sumIngredients(option.ingredients);return `<table><thead><tr><th>Alimento</th><th>Cantidad</th><th>Kcal</th><th>Proteína</th><th>Hidratos</th><th>Grasas</th></tr></thead><tbody>${option.ingredients.map(ing=>{const f=foodById(ing.foodId);if(!f)return '';const m=macroOf(f,ing.grams);return `<tr><td>${esc(foodDisplayName(f))}</td><td>${esc(qtyText(f,ing.grams))}</td><td>${fmt1(m.kcal)}</td><td>${fmt1(m.p)} g</td><td>${fmt1(m.c)} g</td><td>${fmt1(m.f)} g</td></tr>`;}).join('')}</tbody><tfoot><tr><th>Total alternativa</th><th></th><th>${fmt1(total.kcal)}</th><th>${fmt1(total.p)} g</th><th>${fmt1(total.c)} g</th><th>${fmt1(total.f)} g</th></tr></tfoot></table>`;};
  const daysHtml=diet.days.map(day=>{const totals=activeTotals(day);const t=day.targets||{};return `${diet.days.length>1?`<h1 class="day">${esc(dayTitle(day))}</h1>`:''}<div class="summary"><strong>Totales de las alternativas seleccionadas:</strong><br>${fmt(totals.kcal)} kcal · Proteína ${fmt1(totals.p)} g · Hidratos ${fmt1(totals.c)} g · Grasas ${fmt1(totals.f)} g<br><small>Objetivo estimado: ${fmt(t.kcal)} kcal · P ${fmt(t.protein)} g · HC ${fmt(t.carbs)} g · G ${fmt(t.fat)} g</small></div>${day.meals.map(meal=>`<h2>${esc(meal.name)}${meal.time?` · ${esc(meal.time)}`:''}</h2>${meal.options.map((option,i)=>`<h3>${esc(optionTitle(option,i))}${option.dish?` · ${esc(option.dish)}`:''}${i===(meal.selected||0)?' (seleccionada)':''}</h3>${optionTable(option)}`).join('')}`).join('')}`;}).join('');
  const fasting=diet.fasting.mode!=='none'?`<div class="box"><strong>Ayuno intermitente:</strong> ${esc(fastingSummary(diet.fasting))}.${diet.fasting.notes?` ${esc(diet.fasting.notes)}`:''}</div>`:'';
  const free=diet.freeMeals.length?`<h2>Comidas libres</h2><ul>${diet.freeMeals.map(fm=>{const r=diet.days[0].meals.find(m=>m.id===fm.replaces);return `<li><strong>${esc(fm.name)}</strong>${fm.when?` · ${esc(fm.when)}`:''} · ${fm.times||1} vez/veces por semana${r?` · sustituye a ${esc(r.name)}`:''}${fm.notes?`<br>${esc(fm.notes)}`:''}</li>`;}).join('')}</ul>`:'';
  const suppHtml=supplementsDocHtml(diet,'word');
  const recipesHtml=recipesDocHtml(diet,'word');
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>${esc(diet.name)}</title><style>body{font-family:Arial,sans-serif;color:#1c1a3a;margin:32px;font-size:11pt}h1{font-size:22pt;color:#14123a;margin-bottom:4px}h1.day{font-size:17pt;color:#7b2cff;border-top:3px solid #ff2fd1;padding-top:10px;margin-top:30px}h2{font-size:14pt;color:#14123a;border-bottom:2px solid #ff2fd1;padding-bottom:5px;margin-top:24px}h3{font-size:11pt;margin:12px 0 6px;color:#3a3570}p{color:#4b4870}table{width:100%;border-collapse:collapse;margin:7px 0 16px;font-size:9pt}th,td{border:1px solid #dcdaf0;padding:6px;text-align:left}th{background:#f1f0fb}tfoot th{background:#fff4fc}.brand{letter-spacing:2px;color:#ff2fd1;font-weight:bold;font-size:9pt}.summary,.box{background:#f4f3fd;border-left:4px solid #00b8cc;padding:12px;margin:15px 0}.foot{margin-top:25px;font-size:8pt;color:#7d7aa0}</style></head><body><div class="brand">JR TRAINING PERFORMANCE · NUTRICIÓN DEPORTIVA</div><h1>${esc(diet.name)}</h1><p>Cliente: <strong>${esc(client?.name||diet.clientName||'')}</strong> · Fecha: ${new Date(diet.createdAt).toLocaleDateString('es-ES')}</p>${diet.notes?`<p>Notas: ${esc(diet.notes)}</p>`:''}${fasting}${weekDocHtml(diet)}${daysHtml}${free}${suppHtml}${recipesHtml}<p class="foot">Documento generado con JR Training Performance Nutrición. Valores estimados a partir de la base de alimentos configurada. Revisar gramajes, equivalencias, alergias, tolerancias y adecuación individual antes de entregar.</p></body></html>`;
  const blob=new Blob(['﻿',html],{type:'application/msword'});downloadBlob(blob,`${safeFilename(diet.name)}.doc`);toast('Documento Word compatible descargado.');
}
function safeFilename(name){return String(name||'plan-nutricional').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-_]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()||'plan-nutricional';}
function downloadBlob(blob,filename){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);}
/* ----- Importar copia de seguridad (pasar datos entre dispositivos) ----- */
let pendingBackup=null;
function validBackup(d){return d&&typeof d==='object'&&Array.isArray(d.clients)&&Array.isArray(d.diets)&&Array.isArray(d.foods);}
function previewBackup(file){
  const box=$('#backup-preview');pendingBackup=null;
  if(file.size>20*1024*1024){box.innerHTML='<div class="diet-alert danger">El archivo es demasiado grande para ser una copia de la app.</div>';return;}
  const reader=new FileReader();
  reader.onload=()=>{
    let data;try{data=JSON.parse(reader.result);}catch(err){box.innerHTML='<div class="diet-alert danger">El archivo no es una copia válida (no se puede leer).</div>';return;}
    if(!validBackup(data)){box.innerHTML='<div class="diet-alert danger">El archivo no es una copia de JR Nutrición (faltan clientes, dietas o alimentos).</div>';return;}
    pendingBackup=data;
    const ids=new Set(state.clients.map(c=>c.id));const newClients=data.clients.filter(c=>!ids.has(c.id)).length;
    const ownFoods=data.foods.filter(f=>!isBaseFood(f.id)).length;
    box.innerHTML=`<div class="allergy-warning">Copia «${escapeHtml(file.name)}»: <strong>${data.clients.length} cliente(s)</strong>, ${data.diets.length} plan(es) y ${ownFoods} alimento(s)/receta(s) propios. En este dispositivo hay ${state.clients.length} cliente(s) y ${state.diets.length} plan(es).</div>
      <div class="share-actions"><button type="button" class="btn btn-primary" id="backup-replace">Reemplazar todo por la copia</button><button type="button" class="btn btn-secondary" id="backup-merge">Combinar / sincronizar (${newClients} cliente(s) nuevo(s))</button></div>
      <p class="small-muted"><strong>Combinar</strong> (recomendado para pasar datos entre PC, móvil y tablet): añade lo nuevo, actualiza cada cliente, plan, alimento o plantilla con su versión más reciente, suma los pesajes de los dos lados y aplica los borrados. <strong>Reemplazar</strong> deja este dispositivo igual que la copia (antes se descarga una copia de lo que hay ahora, por si acaso).</p>`;
    $('#backup-replace').addEventListener('click',()=>applyBackup('replace'));
    $('#backup-merge').addEventListener('click',()=>applyBackup('merge'));
  };
  reader.onerror=()=>{box.innerHTML='<div class="diet-alert danger">No se pudo leer el archivo.</div>';};
  reader.readAsText(file);
}
function applyBackup(mode){
  const data=pendingBackup;if(!data)return;
  if(mode==='replace'){
    if(!confirm('Se sustituirán TODOS los datos de este dispositivo por los de la copia. Antes se descargará una copia de lo actual. ¿Continuar?'))return;
    if(state.clients.length||state.diets.length)exportBackup();
    state=normalizeState(JSON.parse(JSON.stringify(data)));
  } else {
    const r=syncMerge(data);
    state=normalizeState(state);
    toast(`Sincronizado: ${r.added} nuevo(s), ${r.updated} actualizado(s)${r.removed?`, ${r.removed} borrado(s)`:''}.`);
  }
  syncSnap=new Map();pendingBackup=null;currentDiet=null;editingDietId=null;plannerStructure=null;
  saveState();closeModal();renderDashboard();renderClients();renderFoods();renderRecipes();renderStructureEditor();refreshPlannerClientSelect();renderTemplatePicker();renderDietEditor();
  if(mode==='replace')toast('Copia cargada en este dispositivo.');
}
/* Envía la copia con «Compartir» del sistema (móvil) o la descarga (PC). */
async function sendSyncFile(){
  markBackup();
  const d=new Date();const pad=n=>String(n).padStart(2,'0');
  const name=`jr-nutricion-sync-${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
  const file=new File([JSON.stringify(state)],name,{type:'application/json'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Datos JR Nutrición'});toast('Ábrelo en el otro aparato con «📥 Recibir datos» → Combinar.');return;}catch(err){if(err&&err.name==='AbortError')return;}}
  downloadBlob(file,name);toast('Archivo descargado. En el otro aparato: ⚙ Ajustes → «📥 Recibir datos» → Combinar.');
}
const BACKUP_KEY='jr-nutricion-last-backup',SNOOZE_KEY='jr-nutricion-backup-snooze';
function markBackup(){try{localStorage.setItem(BACKUP_KEY,new Date().toISOString());}catch(e){}}
function exportBackup(){markBackup();const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});downloadBlob(blob,`jr-nutricion-copia-${new Date().toISOString().slice(0,10)}.json`);toast('Copia de seguridad descargada.');}

/* ===================== CORTE DE PESO (deportes con categoría) =====================
   Planificación y seguimiento con los márgenes orientativos de la guía ISSN 2025. La app no prescribe
   protocolos de deshidratación: avisa cuando el plan se sale de los márgenes y recuerda las señales de alarma. */
const entryStamp = h => new Date(`${h.date}T${h.time||'08:00'}:00`).getTime();
const fmtDateTime = t => new Date(t).toLocaleString('es-ES',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function cutAnalysis(client){
  const cut=client.cut||{};const cat=Number(cut.category);const wi=cut.weighIn?new Date(cut.weighIn).getTime():NaN;const fight=cut.fight?new Date(cut.fight).getTime():NaN;
  const logs=(client.weightHistory||[]).filter(h=>typeof h.weight==='number').sort((a,b)=>`${a.date}T${a.time||'00:00'}`.localeCompare(`${b.date}T${b.time||'00:00'}`));const last=logs.at(-1);
  const recovery=Number.isFinite(fight)&&Number.isFinite(wi)?(fight-wi)/3600000:null;
  if(!(cat>0)||!Number.isFinite(wi)||!last)return {ready:false,cat,wi,fight,logs,last,recovery};
  const L=G.WEIGHT_CUT.limits;const hours=(wi-entryStamp(last))/3600000;const w=last.weight;const toLose=w-cat;const pct=toLose>0?toLose/w*100:0;
  const max=L.map(l=>({...l,kg:cat/(1-l.pct/100),at:wi-l.h*3600000}));
  const limit=hours<=24?L[2]:hours<=48?L[1]:hours<=72?L[0]:null;
  let status='ok',msg='';const notes=[];
  if(hours<0){status='warn';msg='El pesaje ya ha pasado. Actualiza la fecha del próximo combate.';}
  else if(toLose<=0){msg=`Está en el peso de la categoría o por debajo (${fmt1(w)} kg).`;}
  else if(limit){
    if(pct>limit.pct){status='bad';msg=`Le queda un ${fmt1(pct)} % por perder a ${Math.round(hours)} h del pesaje: por encima del ${fmt1(limit.pct)} % que la guía ISSN 2025 considera adecuado a ${limit.h} h.`;}
    else if(pct>limit.pct*0.8){status='warn';msg=`Cerca del margen: ${fmt1(pct)} % por perder a ${Math.round(hours)} h (orientativo: hasta ${fmt1(limit.pct)} % a ${limit.h} h).`;}
    else msg=`${fmt1(pct)} % por perder a ${Math.round(hours)} h del pesaje: dentro del margen orientativo (${fmt1(limit.pct)} % a ${limit.h} h).`;
  } else {
    const need=w-max[0].kg;const weeks=(hours-72)/168;
    if(need<=0)msg=`Si mantiene el peso, llegará a 72 h del pesaje dentro del margen (máx. orientativo ${fmt1(max[0].kg)} kg).`;
    else{const rate=weeks>0?need/w*100/weeks:Infinity;status=rate>1?'warn':'ok';
      msg=`Para estar en ${fmt1(max[0].kg)} kg a 72 h del pesaje necesita bajar ${fmt1(need)} kg en ${fmt1(Math.max(weeks,0))} semanas: ${Number.isFinite(rate)?fmt1(rate):'—'} % del peso por semana.`;
      notes.push('Referencia de bajada para conservar músculo: 0,5-1 % del peso por semana [Helms 2014, culturismo; tómalo como orientación].');}
    if(hours>24*42&&(w-cat)/cat*100>G.WEIGHT_CUT.offCampPct[1])notes.push(`Está un ${fmt1((w-cat)/cat*100)} % por encima de la categoría: fuera de campamento la guía ISSN 2025 aconseja no pasar del 12-15 %.`);
  }
  if(recovery!==null){
    if(recovery<=G.WEIGHT_CUT.shortRecovery.hours)notes.push(`Solo ${fmt1(recovery)} h entre pesaje y combate: con ≤6 h de recuperación se aconseja que la pérdida aguda no pase del 5 % [Reale et al.].`);
    else if(recovery<20)notes.push(`Pesaje el mismo día (${fmt1(recovery)} h hasta el combate): hay poco tiempo para recuperar; cuanto menor sea el corte agudo, mejor.`);
    else notes.push(`Pesaje la víspera (${fmt1(recovery)} h hasta el combate).`);
  }
  return {ready:true,cat,wi,fight,logs,last,w,toLose,pct,hours,limit,max,status,msg,notes,recovery};
}
function openCutModal(id){
  const client=getClient(id);if(!client||!G)return;
  const cut=client.cut||{};const a=cutAnalysis(client);const W=G.WEIGHT_CUT;
  const urineName=v=>W.urine.find(u=>u[0]===v)?.[1]||'';const feelName=v=>W.feelings.find(f=>f[0]===v)?.[1]||'';
  const recent=a.logs.slice(-14).reverse();
  const html=`<form id="cut-form" class="cut-form"><div class="modal-form-grid cut-grid">
      <label class="field"><span>Categoría (kg)</span><input name="category" type="number" min="30" max="200" step="0.1" required value="${cut.category??''}"></label>
      <label class="field"><span>Pesaje (fecha y hora)</span><input name="weighIn" type="datetime-local" required value="${escapeHtml(cut.weighIn||'')}"></label>
      <label class="field"><span>Combate (fecha y hora)</span><input name="fight" type="datetime-local" value="${escapeHtml(cut.fight||'')}"></label>
      <div class="field"><span>&nbsp;</span><button type="submit" class="btn btn-primary">Guardar</button></div>
    </div><p class="small-muted">Pesaje la víspera (viernes) o el mismo día (sábado por la mañana) con combate por la tarde-noche: la app calcula las horas de recuperación y ajusta los avisos. El peleador verá su categoría y sus pesos de referencia en su enlace.</p></form>
    ${a.ready?`<div class="cut-status ${a.status}" role="status"><strong>${a.status==='bad'?'🔴 Fuera de margen':a.status==='warn'?'🟠 Atención':'🟢 Dentro de margen'}</strong><p>${escapeHtml(a.msg)}</p>${a.notes.map(n=>`<p class="small-muted">${escapeHtml(n)}</p>`).join('')}</div>
    <div class="tracking-summary"><div><span>Último peso</span><strong>${fmt1(a.w)} kg</strong><small>${fmtDateTime(entryStamp(a.last))}</small></div><div><span>Categoría</span><strong>${fmt1(a.cat)} kg</strong><small>Pesaje ${fmtDateTime(a.wi)}</small></div><div><span>Por perder</span><strong>${a.toLose>0?`${fmt1(a.toLose)} kg`:'0 kg'}</strong><small>${fmt1(a.pct)} % del peso</small></div><div><span>Hasta el pesaje</span><strong>${a.hours>=0?`${fmt(a.hours)} h`:'—'}</strong><small>${a.recovery!==null?`Recuperación ${fmt1(a.recovery)} h`:'Sin hora de combate'}</small></div></div>
    <div class="cut-max"><strong>Pesos máximos orientativos</strong> <span class="small-muted">(pérdida restante que la guía ISSN 2025 considera adecuada)</span><div class="cut-max-grid">${a.max.map(m=>`<div class="${m.at<Date.now()?'past':''}"><span>${m.h} h antes · ${fmtDateTime(m.at)}</span><strong>${fmt1(m.kg)} kg</strong><small>≤ ${fmt1(m.pct)} % por perder</small></div>`).join('')}</div></div>`:`<div class="allergy-warning">Indica la categoría y la fecha del pesaje${a.last?'':', y añade al menos un peso'} para ver el análisis.</div>`}
    <div class="progress-panel" id="cut-chart"></div>
    <form id="cut-log" class="tracking-form"><h3>Añadir pesaje</h3><div class="modal-form-grid cut-log-grid">
      <label class="field"><span>Fecha</span><input name="date" type="date" required value="${todayISO()}"></label>
      <label class="field"><span>Hora</span><input name="time" type="time" value="${new Date().toTimeString().slice(0,5)}"></label>
      <label class="field"><span>Peso (kg)</span><input name="weight" type="number" min="30" max="350" step="0.1" required></label>
      <label class="field"><span>Color de orina</span><select name="urine"><option value="">—</option>${W.urine.map(([v,l])=>`<option value="${v}">${v} · ${l}</option>`).join('')}</select></label>
      <label class="field"><span>Sensaciones</span><select name="feel"><option value="">—</option>${W.feelings.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>
      <label class="field"><span>Nota</span><input name="note" maxlength="120" placeholder="Ej. Tras entrenar, en ayunas…"></label>
    </div><div class="modal-footer"><button type="submit" class="btn btn-secondary">Añadir pesaje</button></div></form>
    <div class="tracking-table-wrap"><table class="data-table"><thead><tr><th>FECHA</th><th>HORA</th><th>PESO</th><th>ORINA</th><th>SENSACIONES</th><th>ORIGEN</th><th>NOTA</th></tr></thead><tbody>${recent.map(h=>`<tr class="${h.urine>=7||h.feel===1?'excluded-row':''}"><td>${formatDate(h.date)}</td><td>${escapeHtml(h.time||'—')}</td><td>${fmt1(h.weight)} kg</td><td>${h.urine?`${h.urine} · ${urineName(h.urine)}`:'—'}</td><td>${h.feel?feelName(h.feel):'—'}</td><td><span class="origin-pill ${h.source==='cliente'?'client':''}">${h.source==='cliente'?'Cliente':'Entrenador'}</span></td><td>${escapeHtml(h.note||'—')}</td></tr>`).join('')||'<tr><td colspan="7">Sin pesajes.</td></tr>'}</tbody></table></div>
    <details class="guide-box" open><summary>Cómo se hace un corte más seguro [ISSN 2025]</summary><ul class="cut-list">${W.strategies.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></details>
    <details class="guide-box"><summary>Después del pesaje: rehidratación y recarga</summary><ul class="cut-list"><li>Primero, solución de rehidratación oral a ${W.rehydration.fluid} con ${W.rehydration.sodium} de sodio [ISSN 2025].</li><li>Después, hidratos de absorción rápida, ${W.rehydration.carbs} [ISSN 2025].</li><li>Comidas conocidas, bajas en fibra y grasa, en tomas pequeñas y frecuentes hasta el combate.</li>${a.recovery!==null&&a.recovery<20?'<li>Con pesaje el mismo día, el tiempo para recuperar es corto: planifica y ensaya la recarga en los entrenamientos.</li>':''}</ul></details>
    <div class="diet-alert danger"><strong>Señales de alarma: parar el corte y buscar atención médica</strong><ul>${W.redFlags.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>La pérdida de agua debe hacerse con supervisión. Los efectos a largo plazo de los cortes frecuentes no se conocen bien [ISSN 2025]. Esta herramienta organiza y avisa; no sustituye la valoración de un profesional sanitario.</div>`;
  openModal(`Corte de peso · ${client.name}`,html,{wide:true});
  if(window.JRProgress)JRProgress.renderProgress($('#cut-chart'),a.logs,{emptyClass:'small-muted',refLines:a.cat>0?[{v:a.cat,label:`${fmt1(a.cat)} kg`}]:[]});
  $('#cut-form').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.currentTarget);const cat=Number(fd.get('category'));
    if(!(cat>=30&&cat<=200)){toast('Categoría entre 30 y 200 kg.');return;}
    const wi=String(fd.get('weighIn')||''),fi=String(fd.get('fight')||'');
    if(fi&&new Date(fi)<new Date(wi)){toast('El combate no puede ser antes del pesaje.');return;}
    client.cut={category:cat,weighIn:wi,fight:fi};saveState();openCutModal(id);toast('Corte de peso guardado.');
  });
  $('#cut-log').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.currentTarget);const w=Number(fd.get('weight'));
    if(!(w>=30&&w<=350)){toast('Peso entre 30 y 350 kg.');return;}
    const urine=fd.get('urine')?Number(fd.get('urine')):null;const feel=fd.get('feel')?Number(fd.get('feel')):null;
    client.weightHistory=client.weightHistory||[];
    client.weightHistory.push({id:uid(),date:fd.get('date'),time:String(fd.get('time')||''),weight:w,measures:{},urine,feel,note:String(fd.get('note')||'').trim(),source:'entrenador'});
    syncClientWeight(client);saveState();openCutModal(id);renderClients();renderDashboard();toast('Pesaje añadido.');
  });
}

/* ===================== AJUSTES ===================== */
function openSettingsModal(reason){
  const s=state.settings;
  const version=(document.querySelector('.sidebar-version')?.textContent||'').replace(/^.*·\s*/,'');
  const html=`<p class="app-version">Versión de la app: <strong>${escapeHtml(version)}</strong></p><form id="settings-form">${reason?`<div class="allergy-warning">${escapeHtml(reason)}</div>`:''}<div class="modal-form-grid">
    <label class="field"><span>Nombre que verá el cliente</span><input name="coachName" maxlength="60" value="${escapeHtml(s.coachName)}"></label>
    <label class="field"><span>WhatsApp del entrenador (opcional)</span><input name="coachPhone" type="tel" inputmode="tel" placeholder="Ej. 34600111222" value="${escapeHtml(s.coachPhone)}"></label>
    <fieldset class="field full exclusion-field"><legend>Perímetros que se piden al cliente</legend><div class="checkbox-line">${Object.entries(MEASURES).map(([k,l])=>`<label><input type="checkbox" name="measures" value="${k}" ${s.measures.includes(k)?'checked':''}> ${l}</label>`).join('')}</div></fieldset>
    <label class="field"><span>Revisión semanal del cliente</span><div class="input-pair"><select name="reviewDay" aria-label="Día de la revisión">${Object.entries(REVIEW_DAYS).map(([k,l])=>`<option value="${k}" ${s.reviewDay===k?'selected':''}>${l}</option>`).join('')}</select><input name="reviewTime" type="time" value="${escapeHtml(s.reviewTime||'09:00')}" aria-label="Hora de la revisión"></div></label>
    <label class="field"><span>Si el cliente se sale del plan, compensar</span><select name="comp"><option value="0" ${Number(s.comp)===0?'selected':''}>Nada (solo lo registra y te lo envía)</option><option value="50" ${Number(s.comp)===50?'selected':''}>La mitad del exceso (recomendado)</option><option value="100" ${Number(s.comp)===100?'selected':''}>Todo el exceso (con límite)</option></select></label>
    <p class="small-muted full">La compensación solo reduce hidratos y grasas de las comidas que le quedan ese día (como mucho un 40 %), nunca la proteína ni la verdura. Desactívala en personas con mala relación con la comida o antecedentes de TCA: compensar puede reforzar el ciclo de restricción.</p>
    <details class="fold full"${reason||!s.clientPageUrl?' open':''}><summary>Avanzado: direcciones de las páginas, sugerencia de kcal y macros al cliente</summary><div class="modal-form-grid">
    <label class="field full"><span>Dirección pública de la página del cliente</span><input name="clientPageUrl" type="url" inputmode="url" placeholder="https://tu-usuario.github.io/jr-nutricion/cliente.html" value="${escapeHtml(s.clientPageUrl)}"></label>
    <p class="small-muted full">Publica <strong>cliente.html, cliente.css, cliente.js, codec.js, progreso.js, guias.js, logo.js, base-jr.js, foods-bedca.js, fotos.js y la carpeta iconos</strong> en un alojamiento estático gratuito (GitHub Pages, Netlify…). El alojamiento solo sirve esos archivos: la dieta y los registros viajan dentro del enlace y no se guardan en ningún servidor. Los pasos están en el README.</p>
    <label class="field full"><span>Dirección de tu app (para recibir las revisiones con un toque)</span><input name="appUrl" type="url" inputmode="url" placeholder="${escapeHtml(appUrl())}" value="${escapeHtml(s.appUrl||'')}"></label>
    <p class="small-muted full">Déjala vacía para usar ${escapeHtml(appUrl())}. El mensaje de revisión del cliente incluirá un enlace que abre tu app con su registro listo para importar.</p>
    <label class="field"><span>Paso de ajuste por tendencia (% de las kcal)</span><input name="trendStep" type="number" min="2" max="15" step="1" value="${escapeHtml(s.trendStep??5)}"></label>
    <label class="field"><span>Tolerancia de peso estable (% por semana)</span><input name="keepTol" type="number" min="0.1" max="1" step="0.05" value="${escapeHtml(s.keepTol??0.25)}"></label>
    <p class="small-muted full">La sugerencia de kcal compara la tendencia del peso con la referencia del objetivo: pérdida 0,5-1 %/semana [Helms 2014] y ganancia 0,25-0,5 %/semana [Iraki 2019]. El paso y la tolerancia de mantenimiento son criterio tuyo. Nunca se aplica sola: tú la revisas y generas el plan.</p>
    <label class="checkbox-line full"><input type="checkbox" name="showMacrosToClient" ${s.showMacrosToClient?'checked':''}> Mostrar al cliente las kcal y macros de cada alternativa</label>
    <label class="checkbox-line full"><input type="checkbox" name="seasonalRecipes" ${s.seasonalRecipes!==false?'checked':''}> En el generador, usar las recetas de temporada solo en su época (invierno, primavera, verano u otoño). Las recetas sin temporada entran siempre.</label>
    <label class="checkbox-line full"><input type="checkbox" name="allowSwaps" ${s.allowSwaps!==false?'checked':''}> Dejar que el cliente cambie un alimento por otro equivalente (⇄) de la base JR, sin sus excluidos, alérgenos ni «no le gusta». Verás los cambios al importar su registro.</label>
    </div></details>
  </div><div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="submit" class="btn btn-primary">Guardar ajustes</button></div></form>
  <section class="backup-box cloud-box" id="cloud-box"></section>
  <section class="backup-box"><h3>Sincronizar con otro dispositivo y copias</h3>
    <p class="small-muted">Tus datos se guardan solo en el navegador de cada aparato. Para pasar los cambios: en el aparato donde has trabajado pulsa <strong>📤 Enviar mis datos</strong> (en el móvil se abre «Compartir»: envíatelo por WhatsApp, correo o Drive; en el PC se descarga). En el otro aparato pulsa <strong>📥 Recibir datos</strong>, elige ese archivo y pulsa <strong>Combinar</strong>. Se queda la versión más reciente de cada cosa y no se pierden pesajes.</p>
    <div class="share-actions"><button type="button" class="btn btn-primary" id="sync-send">📤 Enviar mis datos</button><label class="btn btn-secondary file-btn">📥 Recibir datos…<input type="file" id="backup-file" accept=".json,application/json" hidden></label><button type="button" class="btn btn-ghost" id="backup-export2">↧ Solo descargar copia</button></div>
    <div id="backup-preview" aria-live="polite"></div>
  </section>`;
  openModal('Ajustes',html);if(window.JRCloud)JRCloud.mountSettings($('#cloud-box'));

  $('#backup-export2').addEventListener('click',exportBackup);$('#sync-send').addEventListener('click',sendSyncFile);
  $('#backup-file').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)previewBackup(file);e.target.value='';});
  $('#settings-form').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.currentTarget);
    let url=String(fd.get('clientPageUrl')||'').trim().split('#')[0];
    if(url){
      let parsed;try{parsed=new URL(url);}catch(err){toast('La dirección no es válida. Debe empezar por https://');return;}
      if(!/^https?:$/.test(parsed.protocol)){toast('La dirección debe empezar por https:// (un archivo del ordenador no sirve para el cliente).');return;}
      url=parsed.href;
    }
    const phone=String(fd.get('coachPhone')||'').replace(/\D/g,'');
    if(phone&&(phone.length<8||phone.length>15)){toast('El teléfono debe ir con prefijo internacional y sin +, por ejemplo 34600111222.');return;}
    state.settings={...state.settings,clientPageUrl:url,coachName:String(fd.get('coachName')||'').trim()||DEFAULT_SETTINGS.coachName,coachPhone:phone,measures:fd.getAll('measures').filter(k=>MEASURES[k]),showMacrosToClient:fd.get('showMacrosToClient')==='on',allowSwaps:fd.get('allowSwaps')==='on',seasonalRecipes:fd.get('seasonalRecipes')==='on',comp:[0,50,100].includes(Number(fd.get('comp')))?Number(fd.get('comp')):50,reviewDay:REVIEW_DAYS[fd.get('reviewDay')]?fd.get('reviewDay'):'MO',reviewTime:/^\d{2}:\d{2}$/.test(String(fd.get('reviewTime')))?String(fd.get('reviewTime')):'09:00',appUrl:(()=>{const v=String(fd.get('appUrl')||'').trim().split('#')[0];return /^https:\/\//.test(v)?v:'';})(),trendStep:Math.min(15,Math.max(2,Number(fd.get('trendStep'))||5)),keepTol:Math.min(1,Math.max(0.1,Number(String(fd.get('keepTol')).replace(',','.'))||0.25))};
    state.settingsAt=new Date().toISOString();saveState();closeModal();toast('Ajustes guardados.');
  });
}

/* ===================== ENLACE PARA EL CLIENTE ===================== */
const catCode = f => f.recipe?'r':({protein:'p',carb:'c',fat:'f',fruitveg:'v'}[f.category]||'o');
/* [nombre, cantidad, unidad, kcal, categoría, (ingredientes de la receta escalados)] */
/* Enlace compacto (1.14.0): los alimentos de la base JR y BEDCA y las recetas de la biblioteca viajan como un código
   corto («j12», «b2191», «rtortitas-avena»); la página del cliente tiene esas bases y los reconstruye. Los alimentos
   propios, de marca, editados o con medida casera propia viajan completos. Solo para la página del cliente actual:
   la antigua de Netlify (sin actualizar) recibe el formato completo. */
let compactPayload=false;
const compactLinks=()=>!/netlify\.app/i.test(String(state.settings.clientPageUrl||''));
function foodRef(f){
  if(!f||f.edited||f.brand||Array.isArray(f.portion))return null;
  const m=/^f-(\d+)$/.exec(f.id);if(m){const b=(window.JR_BASE_FOODS||[])[Number(m[1])-1];return b&&b[0]===f.name&&b[6]===f.unit?`j${m[1]}`:null;}
  if(f.source==='BEDCA'&&f.sourceId)return `b${f.sourceId}`;
  if(f.library&&f.recipe&&String(f.id).startsWith('rec-')&&(window.JR_RECIPES||[]).some(r=>`rec-${r.id}`===f.id))return `r${String(f.id).slice(4)}`;
  return null;
}
function fullItem(foodId,grams){
  const f=foodById(foodId);if(!f)return null;
  if(compactPayload){const ref=foodRef(f);if(ref)return [ref,round(grams,1)];}
  const out=[`${f.recipe?'🍳 ':''}${foodDisplayName(f)}${f.recipe?' (receta)':''}`,round(grams,1),f.unit==='ml'?'ml':'g',round(f.kcal*grams/100),catCode(f),null];
  if(f.recipe){const base=f.recipe.finalWeight||(f.recipe.items||[]).reduce((a,x)=>a+(Number(x.grams)||0),0)||grams;const k=grams/base;
    out[5]=(f.recipe.items||[]).map(it=>{const g=foodById(it.foodId);return g?[foodDisplayName(g),round(it.grams*k,it.grams*k<10?1:0),g.unit==='ml'?'ml':'g',catCode(g),portionSpec(g)]:null;}).filter(Boolean);}
  const ps=portionSpec(f);if(ps)out[6]=[String(ps[0]),String(ps[1]),Number(ps[2]),Number(ps[3])?1:0];
  return out;
}
function swapRefs(client){
  const ex=excludedSet(client);
  return state.foods.filter(f=>!f.recipe&&!ex.has(f.id)&&['protein','carb','fat','fruitveg'].includes(f.category)).map(foodRef).filter(r=>r&&r[0]==='j');
}
function planYields(diet){
  const out={};const add=f=>{if(f&&f.yieldPer100>0)out[foodDisplayName(f)]=Math.round(f.yieldPer100)/100;};
  diet.days.forEach(d=>d.meals.forEach(m=>m.options.forEach(o=>o.ingredients.forEach(i=>{const f=foodById(i.foodId);add(f);if(f?.recipe)(f.recipe.items||[]).forEach(it=>add(foodById(it.foodId)));}))));
  return out;
}
function buildPlanPayload(diet,client){
  syncSuppDoses(diet);
  const s=state.settings;const mx=!!s.showMacrosToClient;
  const item=(foodId,grams)=>{const f=foodById(foodId);return f?[`${f.recipe?'🍳 ':''}${foodDisplayName(f)}${f.recipe?' (receta)':''}`,round(grams,1),f.unit==='ml'?'ml':'g']:null;};
  compactPayload=compactLinks();
  const startH=sortedHistory(client).slice(-26);const d0=startH[0]?isoDay(startH[0].date):0;
  return {v:compactPayload?4:3,t:'plan',
    coach:{n:s.coachName,ph:s.coachPhone},
    c:{id:client.id,tok:client.shareToken,n:firstName(client.name)},
    p:{id:diet.id,n:diet.name,no:diet.notes||'',d:String(diet.createdAt).slice(0,10),u:todayISO()},
    ms:s.measures.filter(k=>MEASURES[k]),mx:mx?1:0,
    cfg:{cp:Number(s.comp??50),rd:s.reviewDay||'MO',rt:s.reviewTime||'09:00',au:appUrl()},
    // Historial que ya tiene el entrenador: la gráfica del cliente lo muestra aunque cambie de móvil.
    ...(compactPayload
      // Historial compacto: [fecha inicial, [[días desde el inicio, peso×10, perímetros]…]] (últimas 26 mediciones).
      ?{hc:startH.length?[startH[0].date,startH.map(e=>[isoDay(e.date)-d0,typeof e.weight==='number'?Math.round(e.weight*10):null,...(Object.keys(entryMeasures(e)).length?[Object.fromEntries(Object.entries(entryMeasures(e)).map(([k,v])=>[k,Math.round(v*10)/10]))]:[])])]:null}
      :{h:sortedHistory(client).slice(-104).map(e=>[String(e.id).startsWith('c-')?String(e.id).slice(2):`t-${e.id}`,e.date,typeof e.weight==='number'?e.weight:null,entryMeasures(e)])}),
    d:diet.days.map(day=>({l:day.label||'',k:[round(day.targets.kcal),round(day.targets.protein),round(day.targets.carbs),round(day.targets.fat)],
      m:day.meals.map(meal=>({n:meal.name,h:meal.time||'',s:meal.selected||0,o:meal.options.map(option=>{
        const r={i:option.ingredients.map(ing=>fullItem(ing.foodId,ing.grams)).filter(Boolean)};
        const tt=sumIngredients(option.ingredients);if(mx||!compactPayload)r.t=[round(tt.kcal),round(tt.p,1),round(tt.c,1),round(tt.f,1)]; // en el enlace corto, los totales solo si el cliente ve las macros
        if(option.quick)r.q=1;if(option.dish)r.n=String(option.dish).slice(0,80);
        return r;
      })}))})),
    f:diet.fasting.mode!=='none'?{l:FASTING[diet.fasting.mode]?.label||'',s:diet.fasting.start,e:diet.fasting.end,no:diet.fasting.notes||''}:null,
    fm:diet.freeMeals.map(fm=>({n:fm.name,w:fm.when||'',x:fm.times||1,r:diet.days[0].meals.find(m=>m.id===fm.replaces)?.name||'',no:fm.notes||''})),
    sp:(diet.supplements||[]).filter(x=>x.name).map(x=>({n:x.name,a:x.amount??null,u:x.unit||'',t:x.timing||'',d:G?.DAYS[x.days]||'',no:x.notes||'',...(Number(x.perKg)>0?{pk:x.perKg}:{})})),
    ...(diet.challenge&&diet.challenge!=='auto'?{ch:diet.challenge}:{}),
    // 1.29.0: cambios permitidos al cliente = base JR sin sus excluidos/alérgenos/«no le gusta»; rendimiento crudo→cocinado de lo que usa el plan.
    sw:s.allowSwaps!==false?swapRefs(client):[],
    yl:planYields(diet),
    cut:(sportOf(client)?.weightClass&&client.cut&&Number(client.cut.category)>0&&client.cut.weighIn)?{c:Number(client.cut.category),w:client.cut.weighIn,f:client.cut.fight||''}:null,
    rc:recipeUses(diet).map(u=>compactPayload&&foodRef(u.recipe)?{r:String(u.recipe.id).slice(4),g:round(u.grams),w:u.where.join(' · ')}:({n:`${foodDisplayName(u.recipe)} · ${fmt(u.grams)} g`,i:u.items.map(x=>[x.name,round(x.amount,x.amount<10?1:0),x.unit]),w:null,po:null,no:`≈ ${fmt1(u.rations)} ración(es) · En: ${u.where.join(' · ')}
Ingredientes pesados en crudo.${u.steps?`
${u.steps}`:''}`}))
  };
}
async function openShareModal(diet){
  const client=getClient(diet.clientId);
  if(!client){toast('La ficha del cliente de este plan ya no existe.');return;}
  if(!state.settings.clientPageUrl){openSettingsModal('Para generar enlaces, indica primero la dirección donde has publicado la página del cliente.');return;}
  if(!confirmConflictsBeforeExport(diet))return;
  if(!client.shareToken){client.shareToken=randomToken();saveState();}
  let code;
  try{code=await JRCodec.encode(buildPlanPayload(diet,client));}catch(err){console.error(err);toast('No se pudo generar el enlace.');return;}
  // 1.27.0: con la sincronización de GitHub activa se intenta un enlace corto (plan cifrado en un gist secreto); si falla, el largo de siempre.
  let short=null,shortErr='';
  if(window.JRCloud?.enabled()){try{short=await JRCloud.publishPlan(code,diet.id);}catch(err){console.warn(err);shortErr=err.message||'';}}
  const link=short?`${state.settings.clientPageUrl}#s=${short}`:`${state.settings.clientPageUrl}#${JRCodec.PLAN_PARAM}=${code}`;
  const preview=`${new URL('cliente.html',location.href).href}#${JRCodec.PLAN_PARAM}=${code}`;
  diet.sentAt=new Date().toISOString();diet.sentV=PLAN_FEATURES;saveState();renderDashboard();
  const message=`Hola ${firstName(client.name)} 👋 Aquí tienes tu plan «${diet.name}». Desde el mismo enlace puedes apuntar tu peso y medidas y enviármelos.\n(Si al tocarlo no se abre, mantenlo pulsado y elige «Abrir», o cópialo entero en Safari o Chrome.)\n\n${link}`;
  const html=`<p class="small-muted">Enlace del plan <strong>${escapeHtml(diet.name)}</strong> para <strong>${escapeHtml(client.name)}</strong> (${fmt(link.length)} caracteres).</p>
    ${short?'<p class="small-muted">🔗 <strong>Enlace corto</strong>: el plan va cifrado en tu GitHub y la clave solo está en el enlace. Si editas el plan y vuelves a pulsar «Enviar al cliente», el enlace es el mismo y el cliente verá la versión nueva.</p>':(window.JRCloud?.enabled()?`<div class="diet-alert danger">No se pudo crear el enlace corto${shortErr?` (${escapeHtml(shortErr)})`:''}. Te dejo el enlace largo, que funciona igual.</div>`:'<p class="small-muted">Para tener enlaces cortos, activa la sincronización con GitHub en Ajustes.</p>')}
    <label class="field"><span>Enlace</span><textarea id="share-link" rows="4" readonly>${escapeHtml(link)}</textarea></label>
    <div class="share-actions"><button type="button" class="btn btn-primary" id="share-copy">Copiar enlace</button><a class="btn btn-secondary" id="share-whatsapp" target="_blank" rel="noopener noreferrer" href="https://wa.me/${String(client.phone||'').replace(/\D/g,'')}?text=${encodeURIComponent(message)}">Enviar por WhatsApp</a><a class="btn btn-ghost" target="_blank" rel="noopener" href="${escapeHtml(preview)}">Vista previa</a></div>
    <div class="allergy-warning"><strong>Ten en cuenta:</strong> el enlace contiene una copia del plan y el nombre de pila del cliente. Quien lo tenga podrá verlo, así que envíalo solo a la persona interesada. Si cambias la dieta, genera y envía un enlace nuevo. Los registros que te envíe el cliente se añaden con <strong>Importar registro</strong>.</div>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button></div>`;
  openModal('Enlace para el cliente',html);
  $('#share-copy').addEventListener('click',()=>copyText(link,$('#share-link')));
}
async function copyText(text,fallbackField,msg='Enlace copiado.'){
  try{await navigator.clipboard.writeText(text);toast(msg);}
  catch(err){if(fallbackField){fallbackField.focus();fallbackField.select();}toast('No se pudo copiar automáticamente: el texto está seleccionado, pulsa Ctrl+C.');}
}

/* ===================== IMPORTAR REGISTROS DEL CLIENTE ===================== */
function sanitizeClientEntry(e){
  if(!e||typeof e!=='object')return null;
  const date=String(e.d||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(new Date(`${date}T12:00:00`).getTime()))return null;
  const w=e.w===null||e.w===undefined||e.w===''?null:Number(e.w);
  const weight=w!==null&&Number.isFinite(w)&&w>=30&&w<=350?w:null;
  const measures={};
  if(e.m&&typeof e.m==='object')Object.keys(MEASURES).forEach(k=>{const v=Number(e.m[k]);if(e.m[k]!==null&&e.m[k]!==undefined&&e.m[k]!==''&&Number.isFinite(v)&&v>=20&&v<=250)measures[k]=v;});
  const hasQ=e.q&&typeof e.q==='object'&&Object.keys(CHECKIN).some(k=>Number.isInteger(Number(e.q[k])));
  if(weight===null&&!Object.keys(measures).length&&!hasQ)return null;
  const rawId=String(e.i||'').replace(/[^\w-]/g,'').slice(0,40);if(!rawId)return null;
  const time=/^\d{2}:\d{2}$/.test(String(e.t||''))?String(e.t):'';
  const urine=Number.isInteger(e.u)&&e.u>=1&&e.u<=8?e.u:null;const feel=Number.isInteger(e.fe)&&e.fe>=1&&e.fe<=5?e.fe:null;
  const q={};if(e.q&&typeof e.q==='object')Object.keys(CHECKIN).forEach(k=>{const v=Number(e.q[k]);if(Number.isInteger(v)&&v>=1&&v<=5)q[k]=v;});
  return {id:`c-${rawId}`,date,time,weight,measures,urine,feel,checkin:Object.keys(q).length?q:null,note:String(e.n||'').slice(0,200),source:'cliente'};
}
function sanitizeOffplan(x){
  if(!x||typeof x!=='object')return null;const date=String(x.d||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
  const rawId=String(x.i||'').replace(/[^\w-]/g,'').slice(0,40);if(!rawId)return null;const kcal=Number(x.k);
  return {id:`x-${rawId}`,date,meal:String(x.m||'').slice(0,60),foods:String(x.f||'').slice(0,300),kcal:Number.isFinite(kcal)&&kcal>=0&&kcal<20000?Math.round(kcal):null,excess:Number.isFinite(Number(x.e))?Math.round(Number(x.e)):null,adjusted:Number.isFinite(Number(x.a))?Math.round(Number(x.a)):null};
}
async function parseClientLog(text){
  const match=String(text||'').match(new RegExp(`${JRCodec.LOG_PREFIX.replace('.','\\.')}([zj][A-Za-z0-9_-]+)`));
  if(!match)throw new Error('No encuentro ningún código de registro. Pega el mensaje completo que te ha enviado el cliente (contiene «JRREG.»).');
  return parseLogCode(match[1]);
}
function sanitizeDislikes(g){
  if(!Array.isArray(g))return [];const out=[];
  g.slice(0,40).forEach(t=>{t=String(t||'').trim().replace(/\s+/g,' ');if(t.length<2||t.length>40)return;
    if(t[0]==='@'){if(DISLIKE_GROUPS[t]&&!out.includes(t))out.push(t);return;}
    if(!/^[\p{L}\p{N} '’\-]+$/u.test(t)||out.some(u=>u[0]!=='@'&&sameTerm(u,t)))return;out.push(t);});
  return out;
}
/* 1.29.0 · Comidas hechas (ad: [fecha, hechas, total]) y cambios de alimento (cs) que envía el cliente. */
function sanitizeAdherence(ad){const out={};(Array.isArray(ad)?ad:[]).slice(0,60).forEach(r=>{if(!Array.isArray(r)||!/^\d{4}-\d{2}-\d{2}$/.test(String(r[0])))return;const t=Math.round(Number(r[2])),d=Math.round(Number(r[1]));if(t>=1&&t<=12&&d>=0&&d<=t)out[r[0]]=[d,t];});return out;}
function sanitizeSwaps(cs){return (Array.isArray(cs)?cs:[]).slice(0,60).map(r=>Array.isArray(r)&&/^\d{4}-\d{2}-\d{2}$/.test(String(r[0]))?{date:String(r[0]),from:String(r[1]||'').slice(0,100),fq:Number(r[2])||0,to:String(r[3]||'').slice(0,100),tq:Number(r[4])||0,u:r[5]==='ml'?'ml':'g'}:null).filter(x=>x&&x.from&&x.to);}
function adherencePct(map,days=7,until=todayISO()){const end=new Date(`${until}T12:00:00`);let a=0,b=0,n=0;for(let i=0;i<days;i++){const d=new Date(end);d.setDate(d.getDate()-i);const r=(map||{})[d.toISOString().slice(0,10)];if(r){a+=r[0];b+=r[1];n++;}}return b?{pct:Math.round(a*100/b),days:n}:null;}
async function parseLogCode(code){
  let data;try{data=await JRCodec.decode(code);}catch(err){throw new Error('El código está incompleto o dañado. Pide al cliente que lo reenvíe.');}
  if(!data||data.v!==1||data.t!=='log'||!data.c||typeof data.c.id!=='string'||!Array.isArray(data.e)||data.e.length>2000)throw new Error('El código no tiene el formato esperado.');
  const client=getClient(data.c.id);
  if(!client)throw new Error(`La ficha de ${String(data.c.n||'este cliente').slice(0,40)} no está en este aparato. Ábrelo en el aparato donde tienes tus fichas (o pásale antes tus datos con «Enviar mis datos»).`);
  if(!client.shareToken||client.shareToken!==data.c.tok)throw new Error(`El código no coincide con la ficha de ${client.name}. Puede proceder de un enlace de otra copia de la app o estar manipulado.`);
  const entries=data.e.map(sanitizeClientEntry).filter(Boolean);
  const known=new Set((client.weightHistory||[]).map(h=>h.id));
  const offplan=(Array.isArray(data.x)?data.x:[]).slice(0,500).map(sanitizeOffplan).filter(Boolean);
  const knownX=new Set((client.offplan||[]).map(x=>x.id));
  // «No me gusta» enviado por el cliente (g): solo se propone; se añade a la ficha cuando el entrenador pulsa «Importar».
  const have=clientDislikes(client);
  const newDislikes=sanitizeDislikes(data.g).filter(t=>!have.some(u=>u===t||(t[0]!=='@'&&u[0]!=='@'&&sameTerm(u,t))));
  const ad=sanitizeAdherence(data.ad);const haveAd=client.adherence||{};const freshAd=Object.fromEntries(Object.entries(ad).filter(([k,v])=>!haveAd[k]||haveAd[k][0]!==v[0]||haveAd[k][1]!==v[1]));
  const rt=sanitizeChallenges(data.rt);const haveRt=client.challenges||{};const freshRt=Object.fromEntries(Object.entries(rt).filter(([k,v])=>!haveRt[k]||haveRt[k][0]!==v[0]||haveRt[k][1]!==v[1]));
  const sk=x=>`${x.date}|${x.from}|${x.to}|${x.tq}`;const haveSw=new Set((client.swaps||[]).map(sk));const swaps=sanitizeSwaps(data.cs);const freshSw=swaps.filter(x=>!haveSw.has(sk(x)));
  return {client,entries,discarded:data.e.length-entries.length,fresh:entries.filter(e=>!known.has(e.id)),offplan,freshX:offplan.filter(x=>!knownX.has(x.id)),newDislikes,senderName:String(data.c.n||'').slice(0,60),ad,freshAd,freshSw,rt,freshRt};
}
/* 1.27.2: cuando todo el mensaje ya estaba importado, decir qué registros son y dónde verlos (antes solo «Nada nuevo»). */
function alreadyText(r){
  const ds=[...new Set(r.entries.map(e=>e.date))].sort();
  const lastW=[...r.entries].filter(e=>typeof e.weight==='number').sort((a,b)=>`${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).at(-1);
  if(!ds.length)return 'Nada nuevo: este mensaje ya estaba importado.';
  const list=ds.length>4?`${ds.slice(0,2).map(formatDate).join(', ')} … ${formatDate(ds.at(-1))}`:ds.map(formatDate).join(', ');
  return `✓ Ya estaba importado: ${ds.length===1?'el registro del':`los registros del`} ${list}${lastW?` (último peso ${fmt1(lastW.weight)} kg)`:''} ya ${ds.length===1?'está':'están'} en su ficha.</span><span>Si el cliente se ha medido después, pídele que guarde la medición nueva y te reenvíe el mensaje.</span><span><button type="button" class="mini-btn" data-action="track-client" data-id="${escapeHtml(r.client.id)}">📈 Ver su seguimiento</button>`;
}
/* Lee TODOS los códigos de un texto (se pueden pegar los mensajes de varios clientes a la vez) y los agrupa por cliente. */
async function parseClientLogs(text){
  const re=new RegExp(`${JRCodec.LOG_PREFIX.replace('.','\\.')}([zj][A-Za-z0-9_-]+)`,'g');
  const codes=[...new Set([...String(text||'').matchAll(re)].map(m=>m[1]))];
  if(!codes.length)throw new Error('No encuentro ningún registro. Pega el mensaje completo que te ha enviado el cliente (o los de varios clientes a la vez).');
  const byClient=new Map();const errors=[];
  for(const code of codes){
    try{const r=await parseLogCode(code);const cur=byClient.get(r.client.id);
      if(!cur)byClient.set(r.client.id,r);
      else{const ids=new Set(cur.fresh.map(e=>e.id));r.fresh.forEach(e=>{if(!ids.has(e.id))cur.fresh.push(e);});const xs=new Set(cur.freshX.map(x=>x.id));r.freshX.forEach(x=>{if(!xs.has(x.id))cur.freshX.push(x);});cur.entries.push(...r.entries);cur.discarded+=r.discarded;r.newDislikes.forEach(t=>{if(!cur.newDislikes.includes(t))cur.newDislikes.push(t);});Object.assign(cur.ad,r.ad);Object.assign(cur.freshAd,r.freshAd);Object.assign(cur.rt,r.rt||{});Object.assign(cur.freshRt,r.freshRt||{});r.freshSw.forEach(x=>{if(!cur.freshSw.some(y=>y.date===x.date&&y.from===x.from&&y.to===x.to))cur.freshSw.push(x);});}
    }catch(err){errors.push(err.message||'No se pudo leer un código.');}
  }
  return {results:[...byClient.values()],errors};
}
function openImportModal(prefill=''){
  const canRead=!!(navigator.clipboard&&navigator.clipboard.readText);
  const html=`<p class="small-muted">Pega el mensaje que te ha enviado el cliente. Puedes pegar <strong>los de varios clientes a la vez</strong>: se revisan solos. Si el mensaje trae un enlace, basta con tocarlo en WhatsApp.</p>
    ${canRead?'<div class="share-actions"><button type="button" class="btn btn-primary" id="import-paste">📋 Pegar del portapapeles</button></div>':''}
    <label class="field"><span>Mensaje(s) del cliente</span><textarea id="import-text" rows="4" placeholder="Pega aquí el mensaje (contiene un código que empieza por JRREG.)">${escapeHtml(prefill)}</textarea></label>
    <div class="share-actions"><button type="button" class="btn btn-secondary" id="import-check">🔍 Revisar mensaje</button></div>
    <div id="import-preview" class="import-preview" aria-live="polite"></div>
    <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="button" class="btn btn-primary hidden" id="import-confirm">Importar</button></div>`;
  openModal('Importar revisiones',html,{wide:true});
  let pending=[];let seq=0;
  // 1.27.1: en iPhone/iPad el teclado tapaba el resultado y un error al preparar la vista previa la dejaba vacía («no pasa nada»).
  // Ahora siempre hay respuesta visible: «Leyendo…», el resultado o el error, y se cierra el teclado para verlo.
  const showResult=()=>{const ta=$('#import-text');if(ta&&document.activeElement===ta)ta.blur();const btn=$('#import-confirm');const target=btn&&!btn.classList.contains('hidden')?btn:$('#import-preview');if(target&&(target===btn||target.innerHTML))setTimeout(()=>target.scrollIntoView({behavior:'smooth',block:'end'}),300);};
  const check=async(reveal=false)=>{
    const my=++seq;pending=[];$('#import-confirm').classList.add('hidden');const box=$('#import-preview');const text=$('#import-text').value;
    if(!text.trim()){box.innerHTML=reveal?'<div class="diet-alert danger">El recuadro está vacío: pega antes el mensaje del cliente.</div>':'';if(reveal)showResult();return;}
    box.innerHTML='<p class="small-muted">Leyendo el mensaje…</p>';
    try{await renderCheck(my,text,box);}catch(err){console.error(err);if(my===seq)box.innerHTML=`<div class="diet-alert danger">No he podido leer el mensaje (${escapeHtml(err.message||'error desconocido')}). Pide al cliente que lo reenvíe o comprueba que lo has pegado entero.</div>`;}
    if(my===seq&&(reveal||pending.length))showResult();
  };
  const renderCheck=async(my,text,box)=>{
    let out;try{out=await parseClientLogs(text);}catch(err){if(my===seq)box.innerHTML=`<div class="diet-alert danger">${escapeHtml(err.message)}</div>`;return;}
    if(my!==seq)return;
    pending=out.results.filter(r=>r.fresh.length||r.freshX.length||r.newDislikes.length||Object.keys(r.freshAd).length||r.freshSw.length||Object.keys(r.freshRt||{}).length);
    const sign=signed1;
    box.innerHTML=`${out.results.map(r=>{const prev=sortedHistory(r.client).filter(h=>typeof h.weight==='number').at(-1);
      const newW=[...r.fresh].filter(e=>typeof e.weight==='number').sort((a,b)=>`${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).at(-1);
      const q=[...r.fresh].reverse().find(e=>e.checkin)?.checkin;
      const isNew=r.fresh.length||r.freshX.length||r.newDislikes.length||Object.keys(r.freshAd).length||r.freshSw.length||Object.keys(r.freshRt||{}).length;const ap=adherencePct(r.ad);
      return `<div class="import-card ${isNew?'':'muted-card'}"><strong>${escapeHtml(r.client.name)}</strong>
        <span>${r.fresh.length?`${r.fresh.length} registro(s) nuevo(s)`:isNew?'Sin pesajes nuevos':alreadyText(r)}${r.freshX.length?` · ${r.freshX.length} comida(s) fuera del plan`:''}${r.discarded?` · ${r.discarded} descartado(s) por datos fuera de rango`:''}</span>
        ${newW?`<span>⚖️ ${fmt1(newW.weight)} kg${prev?` (${sign(newW.weight-prev.weight)} kg)`:''} · ${formatDate(newW.date)}</span>`:''}${q?`<span>📝 ${escapeHtml(checkinText(q))}</span>`:''}${ap?`<span>✅ Comidas hechas (7 días): <strong>${ap.pct} %</strong> · ${ap.days} día(s) marcados</span>`:''}${Object.keys(r.freshRt||{}).length?`<span>🎯 Retos: ${Object.entries(r.freshRt).sort(([a],[b])=>a.localeCompare(b)).slice(-3).map(([w,[id,d]])=>`${escapeHtml((window.JR_CHALLENGES||[]).find(x=>x.id===id)?.title||id)} ${d}/${(window.JR_CHALLENGES||[]).find(x=>x.id===id)?.goal||window.JR_CHALLENGE_GOAL||5}${d>=((window.JR_CHALLENGES||[]).find(x=>x.id===id)?.goal||window.JR_CHALLENGE_GOAL||5)?' 🏆':''}`).join(' · ')}</span>`:''}${r.freshSw.length?`<span>🔄 Cambios de alimento: ${r.freshSw.slice(0,4).map(x=>`${escapeHtml(x.from)} → ${escapeHtml(x.to)} (${fmt(x.tq)} ${x.u})`).join(' · ')}${r.freshSw.length>4?` y ${r.freshSw.length-4} más`:''}</span>`:''}${r.newDislikes.length?`<span class="import-dislikes">🙅 Pide no tener: <strong>${r.newDislikes.map(t=>`${escapeHtml(dislikeLabel(t))} <small>(${dislikeCount(t)} alimentos)</small>`).join(', ')}</strong><br><small>Se añadirá a su ficha «No le gusta» al importar. Su plan actual no cambia: genera uno nuevo para que se apliquen.</small></span>`:''}</div>`;}).join('')}
      ${out.errors.map(e=>`<div class="diet-alert danger">${escapeHtml(e)}</div>`).join('')}`;
    if(pending.length){const btn=$('#import-confirm');btn.textContent=pending.length>1?`Importar ${pending.length} clientes`:`Importar ${pending[0].client.name}`;btn.classList.remove('hidden');}
  };
  let t=null;const later=(ms=250)=>{clearTimeout(t);t=setTimeout(()=>check(),ms);};
  $('#import-text').addEventListener('input',()=>later());$('#import-text').addEventListener('change',()=>later(0));
  $('#import-text').addEventListener('paste',()=>{clearTimeout(t);t=setTimeout(()=>check(true),50);});
  $('#import-check').addEventListener('click',()=>{clearTimeout(t);check(true);});
  $('#import-paste')?.addEventListener('click',async()=>{try{const txt=await navigator.clipboard.readText();if(!txt.trim()){toast('El portapapeles está vacío: copia antes el mensaje del cliente.');return;}$('#import-text').value=txt;check(true);}catch(err){toast('El navegador no deja leer el portapapeles: mantén pulsado el recuadro y elige «Pegar».');$('#import-text').focus();}});
  $('#import-confirm').addEventListener('click',()=>{
    if(!pending.length)return;let n=0,nx=0;
    pending.forEach(({client,fresh,freshX,newDislikes,freshAd,freshSw,freshRt})=>{if(!Array.isArray(client.weightHistory))client.weightHistory=[];
      if(Object.keys(freshRt||{}).length){const m={...(client.challenges||{}),...freshRt};client.challenges=Object.fromEntries(Object.entries(m).sort(([a],[b])=>a.localeCompare(b)).slice(-26));}
      if(Object.keys(freshAd||{}).length){const m={...(client.adherence||{}),...freshAd};client.adherence=Object.fromEntries(Object.entries(m).sort(([a],[b])=>a.localeCompare(b)).slice(-120));}
      if((freshSw||[]).length)client.swaps=[...(client.swaps||[]),...freshSw].slice(-60);
      if(newDislikes.length)client.dislikes=[...clientDislikes(client),...newDislikes];
      client.weightHistory.push(...fresh);if(freshX.length)client.offplan=[...(client.offplan||[]),...freshX];syncClientWeight(client);client.updatedAt=new Date().toISOString();n+=fresh.length;nx+=freshX.length;});
    saveState();renderClients();renderDashboard();updatePlannerSummary();
    toast(`${n} registro(s)${nx?` y ${nx} comida(s) fuera del plan`:''} importados.`);
    openReviewSummary(pending.map(r=>r.client.id));
  });
  if(prefill)check(true);
}
/* Resumen justo después de importar: lo que ha cambiado y qué hacer con cada cliente. */
function openReviewSummary(ids){
  const sign=signed1;
  const cards=ids.map(getClient).filter(Boolean).map(c=>{const w=weeklyData(c);const t=w.trend;
    const sug=t.status!=='ok'?'Aún no hay datos suficientes para la tendencia (hacen falta 3 pesajes en 10 días o más).':t.wait&&t.dir?'Plan reciente: espera unas 2 semanas antes de cambiar las kcal.':t.dir?`Sugerencia: ${t.dir>0?'subir':'bajar'} ≈ ${fmt(Math.abs(t.delta))} kcal al día (revísalo en Seguimiento).`:'✓ Ritmo dentro del rango: mantener el plan.';
    return `<div class="review-card"><div class="review-head"><strong>${escapeHtml(c.name)}</strong>${trendBadge(t)}</div><ul>
      ${w.lastW?`<li>⚖️ ${fmt1(w.lastW.weight)} kg${w.prevW?` · ${sign(w.lastW.weight-w.prevW.weight)} kg desde el ${formatDate(w.prevW.date)}`:''}</li>`:''}
      ${w.meas.map(m=>`<li>📏 ${escapeHtml(m.label)}: ${fmt1(m.last)} cm (${sign(m.change)} cm)</li>`).join('')}
      <li>📝 ${w.checkin?escapeHtml(checkinText(w.checkin)):'Sin check-in esta semana'}</li>
      ${w.off.length?`<li>🍔 ${w.off.length} comida(s) fuera del plan esta semana</li>`:''}
      <li class="small-muted">${escapeHtml(sug)}</li></ul>
      <div class="row-actions"><button type="button" class="btn btn-primary" data-action="weekly-report" data-id="${escapeHtml(c.id)}">📋 Enviarle mi valoración</button><button type="button" class="btn btn-secondary" data-action="track-client" data-id="${escapeHtml(c.id)}">Seguimiento</button>${t.status==='ok'&&t.dir&&!t.wait?`<button type="button" class="btn btn-ghost" data-action="trend-apply" data-id="${escapeHtml(c.id)}">Preparar ajuste</button>`:''}</div></div>`;});
  openModal(ids.length>1?`Revisión de ${ids.length} clientes`:'Revisión importada',`<div class="review-list">${cards.join('')}</div><p class="small-muted">Datos aportados por el cliente: son mediciones caseras, interprétalas como tendencia. La sugerencia de kcal es orientativa; tú decides.</p><div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button></div>`,{wide:true});
}
/* Recordatorio de la revisión por WhatsApp (al chat del cliente si su ficha tiene el número). */
const daysSince=iso=>iso?Math.floor((Date.now()-Date.parse(iso))/86400000):null;
function remindedTxt(c){const d=daysSince(c.remindedAt);return d!==null&&d<=14?(d===0?'avisado hoy':`avisado hace ${d} día${d===1?'':'s'}`):'';}
function pendingClients(){
  const today=isoDay(todayISO());
  return state.clients.map(c=>{const last=sortedHistory(c).at(-1);return {c,days:last?today-isoDay(last.date):null};}).filter(r=>r.days===null||r.days>=7).sort((a,b)=>(b.days??999)-(a.days??999));
}
function remindClient(id){
  const c=getClient(id);if(!c)return;
  const last=sortedHistory(c).at(-1);const days=last?isoDay(todayISO())-isoDay(last.date):null;const name=firstName(c.name);
  const how='pésate en ayunas, mídete y cuéntame cómo ha ido la semana en tu plan (pestaña «Medirme»), y pulsa «Enviar por WhatsApp».';
  const intro=days===null?`Hola ${name} 👋 Aún no tengo ningún registro tuyo. Esta semana empezamos: ${how}`
    :days>=14?`Hola ${name} 👋 Hace ${days} días que no sé de ti. Retomamos la revisión: ${how}`
    :`Hola ${name} 👋 Toca la revisión semanal: ${how}`;
  const msg=`${intro} ¡Gracias! 💪\n— ${state.settings.coachName||'JR Training Performance'}`;
  const phone=String(c.phone||'').replace(/\D/g,'');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank','noopener');
  if(!phone)toast(`Elige el chat de ${name} en WhatsApp. Si guardas su número en la ficha, irá directo.`);
  c.remindedAt=new Date().toISOString();saveState();
  document.querySelectorAll(`[data-action="remind-client"][data-id="${CSS.escape(id)}"]`).forEach(b=>{b.textContent='✓ Avisado';b.classList.add('done');});
}
/* 1.26.0 · Recordar a todos los pendientes: un botón por cliente (WhatsApp no permite abrir varios chats a la vez). */
function openRemindAll(){
  const rows=pendingClients();
  const html=rows.length?`<p class="small-muted">Pulsa uno a uno: cada botón abre el chat de ese cliente con el mensaje escrito. Quien tenga el teléfono en su ficha irá directo; si no, eliges el chat.</p>
    <div class="weekly-rows">${rows.map(({c,days})=>`<div class="weekly-row is-pending"><div class="wr-name"><strong>${escapeHtml(c.name)}</strong><small>${days===null?'Sin registros':`Último registro hace ${days} días`}${remindedTxt(c)?` · 📣 ${escapeHtml(remindedTxt(c))}`:''}${c.phone?'':' · sin teléfono en la ficha'}</small></div><div class="wr-actions"><button type="button" class="mini-btn" data-action="remind-client" data-id="${escapeHtml(c.id)}">📣 Recordar</button></div></div>`).join('')}</div>`
    :'<p>✓ Todos tus clientes tienen un registro de los últimos 7 días.</p>';
  openModal(`Recordar revisión · ${rows.length} pendiente(s)`,html+'<div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button></div>',{wide:true});
}

/* ===================== DOCUMENTO PDF ===================== */
function dietDocumentHtml(diet){
  const client=getClient(diet.clientId);const esc=escapeHtml;const logo=window.JR_LOGO_SVG||'';
  const optionHtml=(meal,option,i)=>{const sum=sumIngredients(option.ingredients);const selected=i===(meal.selected||0);
    return `<div class="option ${selected?'selected':'other'}"><h4>${escapeHtml(optionTitle(option,i))}${option.dish?` · ${escapeHtml(option.dish)}`:''}${option.quick?' <span class="quick-note">sin cocinar / para llevar</span>':''}${selected?' <span class="tag">Recomendada</span>':''}</h4><table><thead><tr><th>Alimento</th><th class="num">Cantidad</th><th class="num macro">Kcal</th><th class="num macro">Prot.</th><th class="num macro">HC</th><th class="num macro">Grasa</th></tr></thead><tbody>${option.ingredients.map(ing=>{const f=foodById(ing.foodId);if(!f)return '';const m=macroOf(f,ing.grams);return `<tr><td>${esc(foodDisplayName(f))}</td><td class="num">${esc(qtyText(f,ing.grams))}</td><td class="num macro">${fmt(m.kcal)}</td><td class="num macro">${fmt1(m.p)} g</td><td class="num macro">${fmt1(m.c)} g</td><td class="num macro">${fmt1(m.f)} g</td></tr>`;}).join('')}</tbody><tfoot class="macro"><tr><th>Total alternativa</th><th></th><th class="num">${fmt(sum.kcal)}</th><th class="num">${fmt1(sum.p)} g</th><th class="num">${fmt1(sum.c)} g</th><th class="num">${fmt1(sum.f)} g</th></tr></tfoot></table></div>`;};
  const days=diet.days.map((day,di)=>{const totals=activeTotals(day);const t=day.targets||{};
    return `<section class="day ${di?'new-page':''}">${diet.days.length>1?`<h2 class="day-title">${esc(dayTitle(day))}</h2>`:''}<div class="summary macro"><div><span>Alternativas recomendadas</span><strong>${fmt(totals.kcal)} kcal</strong></div><div><span>Proteínas</span><strong>${fmt1(totals.p)} g</strong></div><div><span>Hidratos</span><strong>${fmt1(totals.c)} g</strong></div><div><span>Grasas</span><strong>${fmt1(totals.f)} g</strong></div><div><span>Objetivo estimado</span><strong>${fmt(t.kcal)} kcal</strong></div></div>
    ${day.meals.map(meal=>`<section class="meal"><h3>${esc(meal.name)}${meal.time?` <span class="time">${esc(meal.time)}</span>`:''}</h3>${meal.options.map((o,i)=>optionHtml(meal,o,i)).join('')}</section>`).join('')}</section>`;}).join('');
  const fasting=diet.fasting.mode!=='none'?`<div class="box"><strong>⏱ Ayuno intermitente:</strong> ${esc(fastingSummary(diet.fasting))}.${diet.fasting.notes?` ${esc(diet.fasting.notes)}`:''}</div>`:'';
  const free=diet.freeMeals.length?`<section class="extra"><h2>Comidas libres</h2>${diet.freeMeals.map(fm=>{const r=diet.days[0].meals.find(m=>m.id===fm.replaces);return `<div class="box"><strong>${esc(fm.name)}</strong>${fm.when?` · ${esc(fm.when)}`:''} · ${fm.times||1} ${Number(fm.times)>1?'veces':'vez'} por semana${r?` · en lugar de ${esc(r.name)}`:''}${fm.notes?`<br>${esc(fm.notes)}`:''}</div>`;}).join('')}</section>`:'';
  const recipesHtml=recipesDocHtml(diet,'pdf');
  const css=`@page{size:A4;margin:14mm 13mm}*{box-sizing:border-box}body{font-family:Manrope,'DM Sans',Arial,Helvetica,sans-serif;color:#1c1a3a;margin:0;padding:24px;font-size:10.5pt;background:#fff}
  .toolbar{position:sticky;top:0;display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;background:#0d0b1e;color:#ecebff;padding:12px 16px;margin:-24px -24px 24px;font-size:13px;z-index:2;border-bottom:3px solid #ff2fd1}.toolbar button{background:#19f0ff;color:#0d0b1e;border:0;border-radius:7px;padding:9px 14px;font-weight:800;cursor:pointer}.toolbar small{color:#a29fd0}
  .doc-head{display:flex;gap:18px;align-items:center;background:#0d0b1e;color:#ecebff;padding:18px 22px;border-radius:12px 12px 0 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.logo{width:86px;flex:0 0 86px;color:#19f0ff}.logo svg{width:100%;height:auto;display:block}
  .stripes{height:8px;border-radius:0 0 12px 12px;background:linear-gradient(90deg,#ffd319 0 20%,#ff901f 20% 40%,#ff2fd1 40% 60%,#7b2cff 60% 80%,#19f0ff 80%);-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .brand{letter-spacing:2.5px;color:#ff2fd1;font-weight:800;font-size:8pt}h1{font-size:19pt;margin:4px 0 2px;letter-spacing:-.4px}.doc-head p{margin:0;color:#c4c1ee}
  .notes{margin:14px 0 0;color:#4b4870}.summary{display:flex;flex-wrap:wrap;gap:8px 24px;background:#f4f3fd;border-left:4px solid #7b2cff;border-radius:6px;padding:10px 14px;margin:14px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.summary span{font-size:8.5pt;color:#5d5a86}.summary strong{display:block;font-size:12pt;color:#1c1a3a}
  .box{background:#f1fcfe;border-left:4px solid #00b8cc;border-radius:6px;padding:10px 14px;margin:10px 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .how{font-size:9pt;color:#4b4870}h2{font-size:14pt;color:#14123a;margin:22px 0 8px}h2.day-title{font-size:16pt;color:#7b2cff;border-bottom:3px solid #ff2fd1;padding-bottom:4px}
  h3{font-size:12pt;color:#14123a;border-bottom:2px solid #19f0ff;padding-bottom:4px;margin:18px 0 8px;break-after:avoid}.time{font-size:9pt;color:#7b2cff;font-weight:700;margin-left:6px}h4{font-size:10pt;margin:10px 0 4px;color:#3a3570}
  .tag{background:#ff2fd1;color:#fff;border-radius:10px;padding:1px 7px;font-size:8pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .option,.recipe,.box{break-inside:avoid}table{width:100%;border-collapse:collapse;margin:0 0 8px;font-size:9pt}th,td{border:1px solid #dcdaf0;padding:5px 6px;text-align:left}th{background:#f1f0fb;-webkit-print-color-adjust:exact;print-color-adjust:exact}.num{text-align:right;white-space:nowrap}tfoot th{background:#fff4fc}
  .recipe ul{margin:4px 0 6px;padding-left:18px}.recipe p{margin:2px 0;color:#4b4870}
  .quick-note{font-size:8pt;font-weight:600;color:#b8860b;margin-left:4px}body.hide-macros .macro{display:none}body.only-selected .option.other{display:none}
  footer{margin-top:22px;padding-top:10px;border-top:1px solid #dcdaf0;font-size:8pt;color:#7d7aa0;line-height:1.5}footer .ig{color:#ff2fd1;font-weight:700}
  @media print{body{padding:0}.toolbar{display:none}.new-page{break-before:page}}`;
  const script=`document.getElementById('print').onclick=()=>window.print();document.getElementById('only-sel').onchange=e=>document.body.classList.toggle('only-selected',e.target.checked);document.getElementById('macros').onchange=e=>document.body.classList.toggle('hide-macros',!e.target.checked);`;
  return `<!doctype html><html lang="es-ES"><head><meta charset="utf-8"><title>${esc(diet.name)} · ${esc(client?.name||diet.clientName||'')}</title><style>${css}</style></head><body>
  <div class="toolbar"><button id="print">Imprimir / Guardar como PDF</button><label><input type="checkbox" id="only-sel"> Solo la alternativa recomendada</label><label><input type="checkbox" id="macros" checked> Mostrar kcal y macros</label><small>En el diálogo de impresión elige «Guardar como PDF» como destino.</small></div>
  <header class="doc-head"><div class="logo">${logo}</div><div><div class="brand">JR TRAINING PERFORMANCE · NUTRICIÓN DEPORTIVA</div><h1>${esc(diet.name)}</h1><p>${esc(client?.name||diet.clientName||'')} · ${new Date(diet.createdAt).toLocaleDateString('es-ES')}</p></div></header><div class="stripes"></div>
  ${diet.notes?`<p class="notes"><strong>Notas:</strong> ${esc(diet.notes)}</p>`:''}
  ${fasting}
  <p class="how">Elige una alternativa en cada comida. Las cantidades son en gramos (g) o mililitros (ml) y se refieren al alimento en el estado que indica su nombre (crudo, cocido, escurrido…).</p>
  ${diet.week?`<section class="extra">${weekDocHtml(diet)}</section>`:''}${days}${free}${supplementsDocHtml(diet,'pdf')}${recipesHtml}
  <footer>Documento preparado por ${esc(state.settings.coachName)} · <span class="ig">@JR_TRAININGPERF</span>. Las cantidades y valores nutricionales son estimaciones basadas en tablas de composición (BEDCA y referencias orientativas) y pueden variar según marca, variedad y preparación. Ante cualquier duda, alergia o cambio en tu salud, consulta antes de seguir el plan.</footer>
  <script>${script}<\/script></body></html>`;
}
function openPdfDocument(diet){
  const w=window.open('','_blank');
  if(!w){toast('El navegador ha bloqueado la ventana del documento. Permite las ventanas emergentes para esta página.');return;}
  w.document.open();w.document.write(dietDocumentHtml(diet));w.document.close();
  setTimeout(()=>{try{w.focus();w.print();}catch(err){/* el usuario puede usar el botón del documento */}},500);
}

/* ===================== 1.8.0 · TENDENCIA, PLANTILLAS Y RESUMEN SEMANAL ===================== */
const signed1 = n => {const r=Math.round(n*10)/10;return r===0?'0':`${r>0?'+':''}${fmt1(r)}`;};
const isoDay = iso => Date.parse(`${iso}T00:00:00Z`)/86400000;
/* Platos y recetas de los últimos planes del cliente, para que el plan nuevo no los repita. */
function planHistoryAvoid(clientId,exceptId=null,last=2){
  const diets=state.diets.filter(d=>d.clientId===clientId&&d.id!==exceptId).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,last);
  const dishes=new Set(),recipes=new Set();
  diets.forEach(d=>d.days.forEach(day=>day.meals.forEach(m=>m.options.forEach(o=>{if(o.dish)dishes.add(o.dish);o.ingredients.forEach(i=>{if(foodById(i.foodId)?.recipe)recipes.add(i.foodId);});}))));
  return {avoidDishes:dishes,avoidRecipes:recipes,count:diets.length};
}
/* 1.30.0 · Cumpleaños (con fecha de nacimiento) y aniversario de alta (fecha de creación de la ficha): aviso de hoy a 3 días. */
function ageFrom(iso){const b=new Date(`${iso}T12:00:00`),t=new Date(`${todayISO()}T12:00:00`);let a=t.getFullYear()-b.getFullYear();if(t.getMonth()<b.getMonth()||(t.getMonth()===b.getMonth()&&t.getDate()<b.getDate()))a--;return a;}
function daysToNext(md){const t=new Date(`${todayISO()}T12:00:00`);const [m,d]=md;let n=new Date(t.getFullYear(),m-1,d,12);if(n<t)n=new Date(t.getFullYear()+1,m-1,d,12);return Math.round((n-t)/86400000);}
function celebrationOf(c){
  const out=[];
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(c.birthDate||''))){const [,m,d]=c.birthDate.split('-').map(Number);const n=daysToNext([m,d]);if(n<=3)out.push({kind:'bday',days:n,label:n===0?'🎂 Cumple hoy':`🎂 Cumple en ${n} día${n>1?'s':''}`});}
  const ca=String(c.createdAt||'').slice(0,10);
  if(/^\d{4}-\d{2}-\d{2}$/.test(ca)){const [y,m,d]=ca.split('-').map(Number);const n=daysToNext([m,d]);
    const yrs=ageFrom(ca)+(n===0?0:1);if(yrs>=1&&n<=3)out.push({kind:'anniv',days:n,years:yrs,label:n===0?`🎉 Hoy hace ${yrs} año${yrs>1?'s':''} contigo`:`🎉 ${yrs} año${yrs>1?'s':''} contigo en ${n} día${n>1?'s':''}`});}
  return out.sort((a,b)=>a.days-b.days)[0]||null;
}
function congratsClient(id){
  const c=getClient(id);if(!c)return;const cel=celebrationOf(c);const name=firstName(c.name);
  const msg=cel?.kind==='anniv'?`¡Hola ${name}! 🎉 ${cel.days===0?'Hoy hace':'Estos días hace'} ${cel.years} año${cel.years>1?'s':''} que empezamos a trabajar juntos. Gracias por tu confianza y tu constancia: ¡a por más! 💪\n— ${state.settings.coachName||'JR Training Performance'}`
    :`¡Feliz cumpleaños, ${name}! 🎂 Que tengas un gran día. Disfruta, que el plan también sabe de celebraciones 😉 💪\n— ${state.settings.coachName||'JR Training Performance'}`;
  const phone=String(c.phone||'').replace(/\D/g,'');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank','noopener');
  if(!phone)toast(`Elige el chat de ${name} en WhatsApp. Si guardas su número en la ficha, irá directo.`);
}
/* 1.29.1 · Funciones nuevas que viajan en el enlace del plan (2 = cambios de alimento y rendimiento crudo). Si el último
   plan de un cliente se envió antes, el Panel avisa. Con enlace corto se actualiza sin mandar nada: el cliente ve el
   plan nuevo en el mismo enlace. */
const PLAN_FEATURES=2;
async function resendPlan(id,quiet){
  const c=getClient(id);const d=c&&latestDiet(c);if(!d)return false;
  if(!window.JRCloud?.hasLink?.(d.id)){if(!quiet)openShareModal(d);return false;}
  try{const code=await JRCodec.encode(buildPlanPayload(d,c));await JRCloud.publishPlan(code,d.id);d.sentAt=new Date().toISOString();d.sentV=PLAN_FEATURES;saveState();
    if(!quiet){toast(`Enlace actualizado: ${firstName(c.name)} verá el plan nuevo al abrir su enlace de siempre.`);renderDashboard();renderClients();}return true;}
  catch(err){console.warn(err);if(!quiet)toast('No se pudo actualizar el enlace corto. Envíale el plan de nuevo.');return false;}
}
async function resendAllQuick(){
  const ids=state.clients.filter(c=>{const d=latestDiet(c);return d&&(Number(d.sentV)||0)<PLAN_FEATURES&&window.JRCloud?.hasLink?.(d.id);}).map(c=>c.id);
  let ok=0;for(const id of ids){if(await resendPlan(id,true))ok++;}
  toast(`${ok} enlace(s) actualizado(s).${ok<ids.length?` ${ids.length-ok} no se pudieron actualizar.`:''}`);renderDashboard();renderClients();
}
/* ¿Toca cambiar el plan? Según «Cambiar el plan cada…» de la ficha y la fecha del último plan. */
function planDue(client){
  const n=Number(client.planEvery)||0;const d=latestDiet(client);if(!n||!d)return null;
  const weeks=(isoDay(todayISO())-isoDay(String(d.createdAt).slice(0,10)))/7;
  return weeks>=n?{weeks:Math.floor(weeks),every:n,diet:d}:null;
}
function startNewPlan(id){
  setPlannerClient(id);const c=getClient(id);
  setTimeout(()=>{$('#generate-diet')?.scrollIntoView({behavior:'smooth',block:'center'});},150);
  toast(`Revisa los objetivos de ${firstName(c?.name||'')} y pulsa «Generar»: el plan nuevo no repetirá los platos de los anteriores.`);
}
/* ===== Corte de peso hasta un peso objetivo (fase de semanas o meses) =====
   client.phase = {start, startWeight, target, strategy, deadline}. Las estrategias y sus fuentes están en guias.js.
   Calcula el ritmo, la duración (con pausas si las hay), los hitos semanales y si va en ritmo. */
function cutPlan(client,ph=client.phase){
  const S=G?.CUT_STRATEGIES;if(!ph||!S||!S[ph.strategy])return null;
  const st=S[ph.strategy];const w0=Number(ph.startWeight),tgt=Number(ph.target);if(!(w0>0&&tgt>0&&tgt<w0))return null;
  const total=w0-tgt;const cyc=st.cycle;const frac=cyc?cyc[0]/(cyc[0]+cyc[1]):1;
  let rate=(st.rate[0]+st.rate[1])/2,needed=null;
  const startDay=isoDay(ph.start||todayISO());
  if(ph.deadline){const wk=(isoDay(ph.deadline)-startDay)/7;if(wk>0){needed=total/(wk*frac)/w0*100;rate=Math.max(st.rate[0],needed);}}
  const kgWeek=w0*rate/100;
  const schedule=[];let w=w0,n=0;
  while(w>tgt+0.001&&n<156){const brk=cyc?(n%(cyc[0]+cyc[1]))>=cyc[0]:false;if(!brk)w=Math.max(tgt,w-kgWeek);n++;schedule.push({n,date:new Date((startDay+n*7)*86400000).toISOString().slice(0,10),weight:w,brk});}
  const weeks=schedule.length;const endDate=schedule.at(-1)?.date||ph.start;
  const nowWeek=Math.max(0,Math.floor((isoDay(todayISO())-startDay)/7));
  const brkNow=cyc?(nowWeek%(cyc[0]+cyc[1]))>=cyc[0]&&nowWeek<weeks:false;
  const expectedNow=nowWeek===0?w0:(schedule[Math.min(nowWeek,weeks)-1]?.weight??tgt);
  const last=sortedHistory(client).filter(h=>typeof h.weight==='number').at(-1);const actual=last&&isoDay(last.date)>=startDay?last.weight:null;
  const diff=actual===null?null:actual-expectedNow;
  const status=actual===null?'Sin pesajes desde el inicio':actual<=tgt?'🎯 Objetivo alcanzado':Math.abs(diff)<=Math.max(0.5,w0*0.005)?'En ritmo':diff>0?`Por detrás (${signed1(diff)} kg)`:`Adelantado (${signed1(diff)} kg)`;
  const warns=[];
  if(needed!==null&&needed>st.rate[1])warns.push(`Para llegar a la fecha harían falta ${fmt1(needed)} % del peso por semana, por encima del rango de esta estrategia (${fmt1(st.rate[0])}-${fmt1(st.rate[1])} %).`);
  if(rate>1.4)warns.push('Ritmo por encima del 1,4 % semanal, el más rápido estudiado en deportistas [Garthe 2011]: alto riesgo de perder masa muscular y rendimiento. Valora mover el objetivo o la fecha.');
  if(st.warn)warns.push('Estrategia rápida: úsala poco tiempo y vigila fuerza, energía, sueño y estado de ánimo.');
  const h=Number(client.height);if(h>0&&tgt/((h/100)**2)<18.5)warns.push(`El peso objetivo deja un IMC de ${fmt1(tgt/((h/100)**2))}, por debajo de 18,5 (bajo peso según la OMS). Revísalo.`);
  return {st,rate,kgWeek,total,weeks,endDate,schedule,nowWeek:Math.min(nowWeek,weeks),brkNow,expectedNow,actual,status,warns,needed};
}
function phaseHtml(client){
  const ph=client.phase;const c=cutPlan(client);
  if(!ph||!c)return `<div class="trend-box"><strong>🎯 Corte de peso</strong><p class="small-muted">Fija un peso objetivo y una estrategia (progresivo, estándar, rápido, con pausas o con recargas): la app calcula el ritmo, la fecha estimada y si va en ritmo cada semana.</p><button type="button" class="btn btn-secondary" data-action="phase-edit" data-id="${escapeHtml(client.id)}">🎯 Planificar corte de peso</button></div>`;
  return `<div class="trend-box phase-box"><strong>🎯 Corte: ${fmt1(ph.startWeight)} → ${fmt1(ph.target)} kg · ${escapeHtml(c.st.label)}</strong>
    <p>Semana ${c.nowWeek} de ${c.weeks} · ${fmt1(c.rate)} % (${fmt1(c.kgWeek)} kg) por semana de déficit · fin estimado: ${formatDate(c.endDate)}${ph.deadline?` (fecha límite ${formatDate(ph.deadline)})`:''}</p>
    <p>${c.brkNow?'<span class="trend-badge ok">⏸ Semana de pausa: kcal de mantenimiento</span> ':''}Ahora debería pesar ≈ ${fmt1(c.expectedNow)} kg${c.actual!==null?` · último pesaje ${fmt1(c.actual)} kg`:''} · <strong>${escapeHtml(c.status)}</strong></p>
    ${c.warns.map(w=>`<p class="warn-text">⚠ ${escapeHtml(w)}</p>`).join('')}
    <details class="fold"><summary>Hitos semanales</summary><div class="tracking-table-wrap"><table class="data-table"><thead><tr><th>SEMANA</th><th>FECHA</th><th>PESO ESPERADO</th><th></th></tr></thead><tbody>${c.schedule.map(x=>`<tr${x.n===c.nowWeek?' class="row-now"':''}><td>${x.n}</td><td>${formatDate(x.date)}</td><td>${fmt1(x.weight)} kg</td><td>${x.brk?'⏸ Pausa (mantenimiento)':''}</td></tr>`).join('')}</tbody></table></div></details>
    <p class="small-muted">${escapeHtml(c.st.text)} Son estimaciones: el peso varía por agua, glucógeno y sal; la sugerencia de kcal de «Tendencia» usa el ritmo de esta estrategia.</p>
    <div class="row-actions"><button type="button" class="btn btn-secondary" data-action="phase-edit" data-id="${escapeHtml(client.id)}">Editar</button><button type="button" class="btn btn-ghost" data-action="phase-end" data-id="${escapeHtml(client.id)}">Terminar corte</button></div></div>`;
}
function openPhaseModal(id){
  const c=getClient(id);if(!c)return;const S=G?.CUT_STRATEGIES||{};const ph=c.phase||{};
  const w=Number(sortedHistory(c).filter(h=>typeof h.weight==='number').at(-1)?.weight||c.weight);
  const html=`<form id="phase-form"><div class="modal-form-grid">
    <label class="field"><span>Peso de partida (kg)</span><input name="startWeight" type="number" min="30" max="350" step="0.1" required value="${escapeHtml(ph.startWeight??w)}"></label>
    <label class="field"><span>Peso objetivo (kg)</span><input name="target" type="number" min="30" max="350" step="0.1" required value="${escapeHtml(ph.target??'')}"></label>
    <label class="field full"><span>Estrategia</span><select name="strategy">${Object.entries(S).map(([k,v])=>`<option value="${k}" ${(ph.strategy||'slow')===k?'selected':''}>${escapeHtml(v.label)} · ${fmt1(v.rate[0])}-${fmt1(v.rate[1])} %/semana</option>`).join('')}</select></label>
    <label class="field"><span>Fecha de inicio</span><input name="start" type="date" required value="${escapeHtml(ph.start||todayISO())}"></label>
    <label class="field"><span>Fecha límite (opcional)</span><input name="deadline" type="date" value="${escapeHtml(ph.deadline||'')}"></label>
  </div><div id="phase-preview" class="phase-preview" aria-live="polite"></div>
  <p class="small-muted">Para la semana del pesaje en deportes con categoría usa el módulo 🥊 Corte (márgenes ISSN 2025): esto es la fase previa. En personas con antecedentes de trastornos de la conducta alimentaria, no planifiques cortes sin supervisión profesional.</p>
  <div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button><button type="submit" class="btn btn-primary">Guardar corte</button></div></form>`;
  openModal(`Corte de peso · ${c.name}`,html,{wide:true});
  const read=()=>{const fd=new FormData($('#phase-form'));return {startWeight:Number(String(fd.get('startWeight')).replace(',','.')),target:Number(String(fd.get('target')).replace(',','.')),strategy:String(fd.get('strategy')),start:String(fd.get('start')||todayISO()),deadline:String(fd.get('deadline')||'')};};
  const draw=()=>{const r=read();const box=$('#phase-preview');
    if(!(r.target>0)||!(r.startWeight>0)){box.innerHTML='<p class="small-muted">Indica el peso objetivo.</p>';return;}
    if(r.target>=r.startWeight){box.innerHTML='<div class="diet-alert danger">El peso objetivo debe ser menor que el de partida.</div>';return;}
    const p=cutPlan(c,r);if(!p){box.innerHTML='';return;}
    box.innerHTML=`<div class="phase-sum"><div><span>Perder</span><strong>${fmt1(p.total)} kg</strong></div><div><span>Ritmo</span><strong>${fmt1(p.rate)} %/sem</strong><small>${fmt1(p.kgWeek)} kg por semana de déficit</small></div><div><span>Duración</span><strong>${p.weeks} semanas</strong>${p.st.cycle?`<small>con pausas ${p.st.cycle[0]}+${p.st.cycle[1]}</small>`:''}</div><div><span>Fin estimado</span><strong>${formatDate(p.endDate)}</strong></div></div>
      ${p.warns.map(w=>`<p class="warn-text">⚠ ${escapeHtml(w)}</p>`).join('')}<p class="small-muted">${escapeHtml(p.st.text)}</p>${p.st.refeed?`<p class="small-muted">Recargas: ${p.st.refeed} días por semana en kcal de mantenimiento con más hidratos (por ejemplo, los días de entreno más duro).</p>`:''}`;};
  $('#phase-form').addEventListener('input',draw);$('#phase-form').addEventListener('change',draw);draw();
  $('#phase-form').addEventListener('submit',e=>{e.preventDefault();const r=read();
    if(!(r.target>0&&r.startWeight>0&&r.target<r.startWeight)){toast('Revisa los pesos: el objetivo debe ser menor que el de partida.');return;}
    if(r.deadline&&isoDay(r.deadline)<=isoDay(r.start)){toast('La fecha límite debe ser posterior al inicio.');return;}
    c.phase=r;c.updatedAt=new Date().toISOString();saveState();openTrackingModal(id);renderDashboard();toast('Corte guardado. Ajusta las kcal del plan con «Preparar en el planificador» según la tendencia.');});
}
function endPhase(id){const c=getClient(id);if(!c?.phase)return;if(!confirm('¿Terminar el corte de peso? Se borra el objetivo y los hitos (los pesajes se conservan).'))return;delete c.phase;c.updatedAt=new Date().toISOString();saveState();openTrackingModal(id);renderDashboard();}
function latestDiet(client){return state.diets.filter(d=>d.clientId===client.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0]||null;}
/* Tendencia del peso: regresión lineal de los pesajes de las últimas 3 semanas (mín. 3 pesajes en 10 días).
   Compara el ritmo semanal (% del peso) con la referencia del objetivo y sugiere un paso de kcal.
   Es una ayuda para decidir: el profesional revisa adherencia, mediciones y contexto antes de cambiar nada. */
function trendAnalysis(client){
  const pts=sortedHistory(client).filter(h=>typeof h.weight==='number');
  if(pts.length<3)return {status:'few',n:pts.length};
  const end=isoDay(pts.at(-1).date);const win=pts.filter(h=>isoDay(h.date)>=end-21);
  const xs=win.map(h=>isoDay(h.date)),ys=win.map(h=>h.weight);const span=xs.length?Math.max(...xs)-Math.min(...xs):0;
  if(win.length<3||span<10)return {status:'few',n:win.length,span};
  const mx=xs.reduce((a,b)=>a+b,0)/xs.length,my=ys.reduce((a,b)=>a+b,0)/ys.length;
  const den=xs.reduce((a,x)=>a+(x-mx)**2,0);const slope=den?xs.reduce((a,x,i)=>a+(x-mx)*(ys[i]-my),0)/den:0;
  const weekly=slope*7,pct=weekly/my*100;const R=G?.WEIGHT_RATES;
  let kind='keep',range,ref;
  const ph=cutPlan(client);
  if(ph&&ph.brkNow){const tol=Number(state.settings.keepTol)||0.25;range=[-tol,tol];ref=`Corte con pausas: esta semana toca mantenimiento (${ph.st.label}).`;}
  else if(ph&&ph.actual!==null&&ph.actual<=Number(client.phase.target)){const tol=Number(state.settings.keepTol)||0.25;range=[-tol,tol];ref='Peso objetivo del corte alcanzado: mantener.';}
  else if(ph){kind='loss';const lo=Math.max(ph.st.rate[0],Math.min(ph.rate,ph.st.rate[1]+0.4)-0.15),hi=Math.max(ph.rate+0.15,ph.st.rate[1]);range=[-hi,-lo];ref=`Corte «${ph.st.label}»: ${fmt1(lo)}-${fmt1(hi)} % del peso por semana. ${ph.st.text}`;}
  else if(client.goal==='loss'&&R){kind='loss';range=[-R.loss.max,-R.loss.min];ref=R.loss.text;}
  else if(client.goal==='gain'&&R){kind='gain';range=[R.gain.min,R.gain.max];ref=R.gain.text;}
  else {const tol=Number(state.settings.keepTol)||0.25;range=[-tol,tol];ref=`Peso estable: tolerancia ±${fmt1(tol)} % por semana (criterio tuyo, editable en ⚙ Ajustes; no es una cifra de una guía).`;}
  const dir=pct<range[0]?1:pct>range[1]?-1:0;
  const diet=latestDiet(client);const kcal=Number(diet?.days?.[0]?.targets?.kcal)||calculateTargets(client).kcal;
  const step=Number(state.settings.trendStep)||5;const delta=dir*Math.max(50,Math.round(kcal*step/100/10)*10);
  const age=diet?isoDay(todayISO())-isoDay(String(diet.createdAt).slice(0,10)):null;const wait=age!==null&&age<14;
  return {status:'ok',n:win.length,span,weekly,pct,range,kind,ref,dir,delta,kcal,step,from:win[0].date,to:win.at(-1).date,diet,wait,age};
}
function trendBadge(t){
  if(t.status!=='ok')return '<span class="trend-badge muted">Sin datos suficientes</span>';
  if(t.wait&&t.dir!==0)return '<span class="trend-badge muted" title="El plan actual tiene menos de 2 semanas">⏳ Plan reciente</span>';
  return t.dir===0?'<span class="trend-badge ok">✓ En rango</span>':`<span class="trend-badge ${t.dir>0?'up':'down'}">${t.dir>0?'↑ Subir':'↓ Bajar'} ≈${fmt(Math.abs(t.delta))} kcal</span>`;
}
function trendHtml(client){
  const t=trendAnalysis(client);
  if(t.status!=='ok')return `<div class="trend-box"><strong>📉 Tendencia del peso</strong><p class="small-muted">Hacen falta al menos 3 pesajes repartidos en 10 días o más (dentro de las últimas 3 semanas) para calcular la tendencia. Ahora hay ${t.n||0}.</p></div>`;
  const sign=signed1;
  const what=t.wait&&t.dir!==0?`<p class="trend-ok">⏳ El plan actual se creó el ${formatDate(String(t.diet.createdAt).slice(0,10))} (hace ${fmt(t.age)} días). Espera unas 2 semanas de pesajes con él antes de volver a ajustar las kcal.</p>`:t.dir===0?'<p class="trend-ok">✓ El ritmo está dentro del rango de referencia: de momento, mantener el plan.</p>'
    :`<p class="trend-sug">Sugerencia: <strong>${t.dir>0?'subir':'bajar'} ≈ ${fmt(Math.abs(t.delta))} kcal al día</strong> (${t.step} % de las ${fmt(t.kcal)} kcal del plan actual)${t.kind==='loss'?(t.dir>0?': está perdiendo más rápido de lo recomendado.':': la pérdida va más lenta que la referencia.'):t.kind==='gain'?(t.dir>0?': la ganancia va más lenta que la referencia.':': está ganando más rápido de lo recomendado.'):(t.dir>0?': está bajando de peso.':': está subiendo de peso.')}</p>
      <button type="button" class="btn btn-secondary" data-action="trend-apply" data-id="${escapeHtml(client.id)}">Preparar en el planificador</button>`;
  return `<div class="trend-box ${t.dir===0?'ok':'warn'}"><strong>📉 Tendencia del peso · ${formatDate(t.from)} – ${formatDate(t.to)}</strong>
    <p>${sign(t.weekly)} kg por semana (${sign(t.pct)} % del peso) · ${t.n} pesajes en ${fmt(t.span)} días.</p>
    <p class="small-muted">${escapeHtml(t.ref)}</p>${what}
    <p class="small-muted">Es una estimación orientativa: el peso varía por agua, glucógeno, sal, digestión o ciclo menstrual. Antes de cambiar, revisa el cumplimiento (check-in), los perímetros y las fotos, y espera 2-3 semanas de datos. ${sportOf(client)?.weightClass&&client.cut?.category?'Para el corte de peso de competición usa el módulo 🥊 Corte. ':''}Tú decides.</p></div>`;
}
function applyTrend(id){
  const client=getClient(id);if(!client)return;const t=trendAnalysis(client);if(t.status!=='ok'||!t.dir||t.wait)return;
  setPlannerClient(id);
  const tdee=calculateTargets(client).tdee||1;const m=t.diet?.macro||null;
  const adjFor=kcal=>Math.round(((kcal+t.delta)/tdee-1)*1000)/10;
  const trainK=Number(t.diet?.days?.[0]?.targets?.kcal)||t.kcal;
  $('#diet-goal').dataset.manual='true';
  if(m){$('#protein-factor').value=m.protein||$('#protein-factor').value;if(m.fatMode){$('#fat-mode').value=m.fatMode;$('#fat-value').value=m.fatValue;}}
  $('#calorie-adjust').value=adjFor(trainK);
  const rest=t.diet?.days?.find(d=>d.id==='rest');
  if(rest){$('#day-mode').value='train-rest';$('#rest-adjust').value=adjFor(Number(rest.targets.kcal)||trainK);}
  calculateAndRender();closeModal();$('#calorie-adjust').scrollIntoView({behavior:'smooth',block:'center'});
  toast(`Ajuste preparado (${t.delta>0?'+':''}${fmt(t.delta)} kcal/día). Revísalo y pulsa «Generar dieta editable».`);
}

/* ---------- Plantillas de plan ---------- */
function saveTemplate(diet){
  const name=prompt('Nombre de la plantilla (por ejemplo «Definición 5 comidas»):',diet.name);if(name===null)return;
  const n=String(name).trim().slice(0,80);if(!n){toast('Pon un nombre a la plantilla.');return;}
  const copy=x=>JSON.parse(JSON.stringify(x));
  state.templates.push({id:uid(),name:n,createdAt:new Date().toISOString(),goal:diet.goal,notes:diet.notes||'',days:copy(diet.days),fasting:copy(diet.fasting),freeMeals:copy(diet.freeMeals),supplements:copy(diet.supplements),plan:copy(diet.plan||null),macro:copy(diet.macro||null),fromClient:diet.clientName||''});
  saveState();renderTemplatePicker();toast('Plantilla guardada. Úsala desde el planificador con cualquier cliente.');
}
function renderTemplatePicker(){
  const box=$('#template-box');if(!box)return;const list=state.templates||[];
  box.innerHTML=`<div class="template-head"><strong>⭐ Plantillas de plan</strong><span class="small-muted">Reutiliza una dieta ya hecha: se adapta a las kcal de este cliente.</span></div>${list.length?`<div class="template-row"><select id="template-select" aria-label="Plantilla">${list.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} · ${t.days.length>1?'entreno/descanso · ':''}${t.days[0].meals.length} comidas · ${fmt(t.days[0].targets?.kcal)} kcal</option>`).join('')}</select><button type="button" class="btn btn-secondary" data-action="template-apply">Crear desde plantilla</button><button type="button" class="row-action danger" data-action="template-delete">Eliminar</button></div>`:'<p class="small-muted">Aún no tienes plantillas. En el editor de una dieta, pulsa «⭐ Guardar como plantilla».</p>'}`;
}
function applyTemplate(){
  const client=getClient($('#planner-client').value);if(!client){toast('Selecciona primero un cliente.');return;}
  const t=(state.templates||[]).find(x=>x.id===$('#template-select')?.value);if(!t)return;
  const days=calculateAndRender();if(!days)return;
  if(days.some(d=>d.targets.carbs<0)){toast('Con estas cifras los hidratos salen negativos. Ajusta los objetivos antes de usar la plantilla.');return;}
  const copy=x=>JSON.parse(JSON.stringify(x));const warnings=[];
  const scale=g=>g<10?Math.round(g*10)/10:Math.max(5,Math.round(g/5)*5);
  const newDays=t.days.map(td=>{
    const target=(days.find(d=>d.id===td.id)||days.find(d=>d.id===dayKind(td))||days[0]).targets;const tt=td.targets||{};
    const r=(a,b)=>Number(a)>0&&Number(b)>0?Math.min(3,Math.max(0.33,Number(a)/Number(b))):1;
    // Cada alimento se escala según su macro principal (proteína, hidratos o grasa); verdura y fruta, por las kcal.
    const k={protein:r(target.protein,tt.protein),carb:r(target.carbs,tt.carbs),fat:r(target.fat,tt.fat),other:r(target.kcal,tt.kcal)};
    const kOf=id=>{const f=foodById(id);return f&&!f.recipe&&k[f.category]?k[f.category]:k.other;};
    const meals=copy(td.meals).map(m=>({...m,options:m.options.map(o=>({...o,ingredients:o.ingredients.map(i=>({...i,grams:scale(Number(i.grams)*kOf(i.foodId))}))}))}));
    const day={id:td.id,...(td.kind?{kind:td.kind}:{}),label:td.label,targets:{...target},meals};
    const tot=activeTotals(day);const lbl=td.label?`${td.label}: `:'';
    [['Proteína','p','protein'],['Hidratos','c','carbs'],['Grasa','f','fat']].forEach(([n,a,b])=>{const goal=Number(target[b]);if(goal>0&&Math.abs(tot[a]-goal)/goal>0.12)warnings.push(`${lbl}${n} ${fmt(tot[a])} g frente a ${fmt(goal)} g objetivo. Ajusta cantidades si hace falta.`);});
    return day;
  });
  if(t.days.length!==days.length)warnings.push(`La plantilla tiene ${t.days.length>1?'día de entreno y de descanso':'un solo tipo de día'} y el planificador está en ${days.length>1?'entreno + descanso':'un solo plan'}: se ha usado la estructura de la plantilla.`);
  if((t.supplements||[]).length)warnings.push('Revisa las dosis de los suplementos: venían de la plantilla y dependen del peso de cada persona.');
  const diet={id:uid(),version:2,clientId:client.id,clientName:client.name,goal:$('#diet-goal').value||client.goal,name:$('#diet-name').value.trim()||t.name,notes:$('#diet-notes').value.trim()||t.notes||'',
    createdAt:new Date().toISOString(),macro:t.macro?{...t.macro}:null,days:newDays,targets:{...newDays[0].targets},fasting:{...DEFAULT_FASTING,...copy(t.fasting||{})},freeMeals:copy(t.freeMeals||[]),supplements:copy(t.supplements||[]),warnings,
    seed:Math.floor(Math.random()*2147483647),plan:t.plan?copy(t.plan):null,fromTemplate:t.name};
  migrateDiet(diet);
  const conflicts=dietConflicts(diet);
  if(conflicts.length&&!confirm(`⚠ La plantilla contiene ${conflicts.length} alimento(s) excluido(s) en la ficha de ${client.name} (${[...new Set(conflicts.map(c=>c.food))].join(', ')}).\n\nSe marcarán en rojo en el editor y tendrás que cambiarlos antes de entregar el plan. ¿Continuar?`))return;
  state.diets.push(diet);saveState();currentDiet=diet;editingDietId=diet.id;currentDayId=diet.days[0].id;updatePlannerSummary();renderDietEditor();
  toast('Plan creado desde la plantilla. Revisa cantidades, alimentos excluidos y equivalencias antes de entregarlo.');
  $('#diet-editor').scrollIntoView({behavior:'smooth',block:'start'});
}
function deleteTemplate(){
  const t=(state.templates||[]).find(x=>x.id===$('#template-select')?.value);if(!t)return;
  if(!confirm(`¿Eliminar la plantilla «${t.name}»? Los planes creados con ella no cambian.`))return;
  markDeleted('templates',t.id);state.templates=state.templates.filter(x=>x.id!==t.id);saveState();renderTemplatePicker();toast('Plantilla eliminada.');
}

/* ---------- Resumen semanal por cliente ---------- */
function weeklyData(client){
  const today=isoDay(todayISO());const h=sortedHistory(client);
  const week=h.filter(x=>today-isoDay(x.date)<=7);
  const ws=h.filter(x=>typeof x.weight==='number');const lastW=ws.at(-1)||null;
  const prevW=lastW?[...ws].reverse().find(x=>isoDay(lastW.date)-isoDay(x.date)>=6):null;
  const checkin=[...week].reverse().find(x=>x.checkin&&Object.keys(x.checkin).length)?.checkin||null;
  const off=(client.offplan||[]).filter(x=>today-isoDay(x.date)<=7);
  const meas=Object.keys(MEASURES).map(k=>{const v=h.filter(x=>typeof entryMeasures(x)[k]==='number');if(v.length<2)return null;const a=v.at(-2),b=v.at(-1);if(today-isoDay(b.date)>14)return null;return {k,label:MEASURES[k],last:entryMeasures(b)[k],change:entryMeasures(b)[k]-entryMeasures(a)[k]};}).filter(Boolean);
  return {week,lastW,prevW,checkin,off,meas,trend:trendAnalysis(client)};
}
function renderWeeklySummary(){
  const box=$('#weekly-summary');if(!box)return;
  if(!state.clients.length){box.innerHTML=`<div class="weekly-card empty"><strong>📅 Revisión semanal</strong><p class="small-muted">Cuando crees tu primer cliente, aquí verás quién te ha enviado su revisión y quién no.</p></div>`;return;}
  // Una sola tarjeta: quién ha enviado esta semana (y qué), quién no, y qué hacer con cada uno.
  const sign=signed1;const today=isoDay(todayISO());
  const rows=state.clients.map(c=>{const w=weeklyData(c);const last=sortedHistory(c).at(-1);const days=last?today-isoDay(last.date):null;return {c,w,days,pending:days===null||days>=7};})
    .sort((a,b)=>(b.pending-a.pending)||((b.days??999)-(a.days??999)));
  const pend=rows.filter(r=>r.pending).length;const due=rows.filter(r=>planDue(r.c)).length;
  const day=(REVIEW_DAYS[state.settings.reviewDay]||'Lunes').toLowerCase();
  box.innerHTML=`<section class="weekly-card"><div class="weekly-head"><strong>📅 Revisión semanal</strong><span>${pend?`<b class="warn-text">${pend} pendiente(s)</b> · `:'✓ Todos al día · '}${due?`<b class="warn-text">🔄 ${due} plan(es) por cambiar</b> · `:''}día de revisión: ${escapeHtml(day)} a las ${escapeHtml(state.settings.reviewTime||'09:00')}</span></div>
    <div class="weekly-rows">${rows.map(({c,w,days,pending})=>`<div class="weekly-row ${pending?'is-pending':''}">
      <div class="wr-name"><strong>${escapeHtml(c.name)}</strong><small>${pending?(days===null?'Sin registros':`Pendiente · último hace ${days} días${remindedTxt(c)?` · 📣 ${remindedTxt(c)}`:''}`):`✓ Recibido hace ${days} día${days===1?'':'s'}`}</small></div>
      <div class="wr-data"><span>${w.lastW?`⚖️ ${fmt1(w.lastW.weight)} kg${w.prevW?` <small>(${sign(w.lastW.weight-w.prevW.weight)})</small>`:''}`:'⚖️ —'}</span><span>📝 ${escapeHtml(checkinText(w.checkin))}</span>${w.off.length?`<span class="warn-text">🍔 ${w.off.length}</span>`:''}${trendBadge(w.trend)}${(()=>{const pc=cutPlan(c);return pc?`<span class="phase-chip">🎯 ${fmt1(c.phase.target)} kg · sem ${pc.nowWeek}/${pc.weeks} · ${escapeHtml(pc.status)}${pc.brkNow?' · ⏸ pausa':''}</span>`:'';})()}${(()=>{const d=planDue(c);return d?`<span class="trend-badge down">🔄 Plan de hace ${d.weeks} sem.</span>`:'';})()}</div>
      <div class="wr-actions">${pending?`<button type="button" class="mini-btn" data-action="remind-client" data-id="${escapeHtml(c.id)}">📣 Recordar</button>`:`<button type="button" class="mini-btn" data-action="weekly-report" data-id="${escapeHtml(c.id)}">📋 Valoración</button>`}${planDue(c)?`<button type="button" class="mini-btn" data-action="new-plan" data-id="${escapeHtml(c.id)}">🔄 Nuevo plan</button>`:''}<button type="button" class="mini-btn" data-action="track-client" data-id="${escapeHtml(c.id)}">Seguimiento</button></div>
    </div>`).join('')}</div>
    ${pend>1?`<div class="structure-actions"><button type="button" class="mini-btn" data-action="remind-all">📣 Recordar a los ${pend} pendientes…</button></div>`:''}
    <p class="small-muted">La etiqueta de kcal es una sugerencia según la tendencia del peso de las últimas 3 semanas (orientativa; ábrela en «Seguimiento»).</p></section>`;
}
function weeklyReportText(client){
  const w=weeklyData(client);const sign=signed1;const pct={1:'≤25 %',2:'50 %',3:'75 %',4:'90 %',5:'100 %'};
  const L=[`📊 Resumen semanal · ${firstName(client.name)}`,`${state.settings.coachName||'JR Training Performance'} · ${formatDate(todayISO())}`,''];
  if(w.lastW)L.push(`⚖️ Peso: ${fmt1(w.lastW.weight)} kg${w.prevW?` (${sign(w.lastW.weight-w.prevW.weight)} kg desde el ${formatDate(w.prevW.date)})`:''}`);
  if(w.trend.status==='ok')L.push(`📉 Tendencia: ${sign(w.trend.weekly)} kg por semana`);
  w.meas.forEach(m=>L.push(`📏 ${m.label}: ${fmt1(m.last)} cm (${sign(m.change)} cm)`));
  if(w.checkin){const q=w.checkin;L.push(`📝 Tu semana: ${[q.e?`energía ${q.e}/5`:'',q.h?`hambre ${q.h}/5`:'',q.s?`sueño ${q.s}/5`:'',q.c?`plan seguido ${pct[q.c]}`:''].filter(Boolean).join(' · ')}`);}
  if(w.off.length)L.push(`🍔 Comidas fuera del plan esta semana: ${w.off.length}`);
  if(L.length===3)L.push('Esta semana no tengo registros tuyos: recuerda pesarte, medirte y enviármelo 🙏');
  L.push('','💬 Valoración:','(escribe aquí tu comentario)','','🎯 Para esta semana:','(objetivo o cambio)');
  return L.join('\n');
}
function openWeeklyReport(id){
  const client=getClient(id);if(!client)return;
  openModal(`Resumen semanal · ${client.name}`,`<p class="small-muted">Edita el texto (valoración y objetivo) y envíaselo. No incluye la sugerencia de kcal: esa decisión es tuya y la aplicas en el plan.</p><textarea id="weekly-text" class="weekly-text" rows="16">${escapeHtml(weeklyReportText(client))}</textarea><div class="modal-footer"><button type="button" class="btn btn-ghost" data-action="close-modal">Cerrar</button><button type="button" class="btn btn-secondary" id="weekly-copy">Copiar</button><button type="button" class="btn btn-primary" id="weekly-wa">Enviar por WhatsApp</button></div>`);
  $('#weekly-copy').addEventListener('click',()=>copyText($('#weekly-text').value,$('#weekly-text'),'Resumen copiado.'));
  $('#weekly-wa').addEventListener('click',()=>{window.open(`https://wa.me/?text=${encodeURIComponent($('#weekly-text').value)}`,'_blank','noopener');});
}

function bindEvents(){
  $$('.nav-link').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.view)));
  document.addEventListener('click',event=>{
    const viewBtn=event.target.closest('[data-go]');if(viewBtn){showView(viewBtn.dataset.go);return;}
    const btn=event.target.closest('[data-action]');
    document.querySelectorAll('.more-menu[open]').forEach(m=>{if(!btn||m.contains(btn)||!m.contains(event.target))m.open=false;});
    if(!btn)return;
    const {action,id}=btn.dataset;
    if(action==='new-client')openClientModal();
    else if(action==='backup-now'){exportBackup();renderBackupReminder();}
    else if(action==='cloud-setup'){openSettingsModal();setTimeout(()=>{const b=$('#cloud-box');if(b)b.scrollIntoView({behavior:'smooth',block:'start'});},120);}
    else if(action==='backup-snooze'){try{localStorage.setItem(SNOOZE_KEY,new Date(Date.now()+86400000).toISOString().slice(0,10));}catch(e){}renderBackupReminder();}
    else if(action==='edit-client')openClientModal(id);
    else if(action==='delete-client')deleteClient(id);
    else if(action==='plan-client')setPlannerClient(id);
    else if(action==='track-client')openTrackingModal(id);
    else if(action==='monthly-report')openReportModal(id);
    else if(action==='delete-weight')deleteWeightEntry(btn.dataset.client,btn.dataset.weight);
    else if(action==='close-modal')closeModal();
    else if(action==='edit-food')openFoodModal(id);
    else if(action==='delete-food')deleteFood(id);
    else if(action==='dup-recipe')duplicateRecipe(id);
    else if(action==='recipe-moment'){recipeMoment=id;renderRecipes();}
    else if(action==='open-diet')openDiet(id);
    else if(action==='delete-diet')deleteDiet(id);
    else if(['st-add','st-remove','st-normalize'].includes(action))handleStructureClick(btn);
    else if(['select-option','remove-ingredient','add-ingredient','save-diet','copy-diet','eatout-guide','adjust-diet','reroll-meal','export-word','print-diet','share-diet','select-day','free-add','free-remove','fasting-spread','supp-remove','reroll-diet','shopping-list','save-template'].includes(action))handleDietEditorClick(btn);
    else if(action==='apply-sport')applySportDefaults();
    else if(action==='cut-client')openCutModal(id);
    else if(action==='trend-apply')applyTrend(id);
    else if(action==='template-apply')applyTemplate();
    else if(action==='template-delete')deleteTemplate();
    else if(action==='weekly-report')openWeeklyReport(id);
    else if(action==='remind-client')remindClient(id);
    else if(action==='remind-all')openRemindAll();
    else if(action==='import-review')openImportModal();
    else if(action==='new-plan')startNewPlan(id);
    else if(action==='resend-plan')resendPlan(id);
    else if(action==='congrats')congratsClient(id);
    else if(action==='resend-all')resendAllQuick();
    else if(action==='phase-edit')openPhaseModal(id);
    else if(action==='phase-end')endPhase(id);
  });
  $('#quick-add-client').addEventListener('click',()=>openClientModal());$('#add-client-btn').addEventListener('click',()=>openClientModal());$('#planner-new-client').addEventListener('click',()=>openClientModal());
  $('#add-food-btn').addEventListener('click',()=>openFoodModal());$('#backup-btn')?.addEventListener('click',exportBackup);
  $('#client-search').addEventListener('input',renderClients);$('#client-sort').addEventListener('change',renderClients);$('#client-filters').addEventListener('click',e=>{const b=e.target.closest('.chip-btn');if(!b)return;clientFilter=b.dataset.filter;renderClients();});const refilterFoods=()=>{foodLimit=50;renderFoods();};$('#food-search').addEventListener('input',refilterFoods);$('#food-category-filter').addEventListener('change',refilterFoods);$('#food-source-filter').addEventListener('change',refilterFoods);$('#foods-more')?.addEventListener('click',()=>{foodLimit+=100;renderFoods();});
  $('#settings-btn').addEventListener('click',()=>openSettingsModal());$('#import-log-btn').addEventListener('click',()=>openImportModal());
  $('#planner-client').addEventListener('change',()=>{$('#diet-goal').dataset.manual='';applyClientTrainDays();updatePlannerSummary();refreshSportTemplateSelect();});
  refreshSportTemplateSelect();$('#sport-template')?.addEventListener('change',e=>{if(e.target.value)applySportTemplate(e.target.value);});
  $('#diet-goal').addEventListener('change',()=>{const client=getClient($('#planner-client').value);if(client){$('#diet-goal').dataset.manual='true';$('#calorie-adjust').value=GOALS[$('#diet-goal').value].adjustment;$('#rest-adjust').value=GOALS[$('#diet-goal').value].adjustment-10;calculateAndRender();}});
  ['#calorie-adjust','#protein-factor','#fat-value','#rest-adjust'].forEach(sel=>$(sel).addEventListener('input',calculateAndRender));
  $('#macro-preset')?.addEventListener('change',e=>{if(e.target.value)applyMacroPreset(e.target.value);});
  $('#fat-mode').addEventListener('change',()=>{$('#fat-value').value=$('#fat-mode').value==='pct'?30:0.8;$('#fat-value').step=$('#fat-mode').value==='pct'?'1':'0.05';calculateAndRender();});
  $('#day-mode').addEventListener('change',calculateAndRender);
  const syncWeekUi=()=>{$('#week-days').classList.toggle('hidden',!$('#opt-week').checked);if($('#opt-week').checked)$('#day-mode').value='train-rest';};
  $('#opt-week').addEventListener('change',()=>{syncWeekUi();calculateAndRender();});
  document.querySelectorAll('.wk-train').forEach(x=>x.addEventListener('change',()=>{state.settings.planTrainDays=plannerInputs().train;calculateAndRender();}));
  $('#opt-week').checked=state.settings.planWeek===true;(state.settings.planTrainDays||[]).forEach(k=>{const c=document.querySelector(`.wk-train[value="${Number(k)}"]`);if(c)c.checked=true;});syncWeekUi();
  $('#meal-structure').addEventListener('input',handleStructureInput);$('#meal-structure').addEventListener('change',handleStructureInput);
  $('#add-recipe-btn').addEventListener('click',()=>openRecipeModal());$('#add-recipe-btn2').addEventListener('click',()=>openRecipeModal());
  $('#recipe-search').addEventListener('input',renderRecipes);$('#recipe-diet').addEventListener('change',renderRecipes);
  $('#generate-diet').addEventListener('click',generateDiet);
  $('#diet-editor').addEventListener('change',handleDietEditorChange);
  $('#modal-close').addEventListener('click',closeModal);$('#modal-backdrop').addEventListener('click',e=>{if(e.target.id==='modal-backdrop')closeModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
}
function init(){
  stampChanges();
  if(state.__movedClientPage){delete state.__movedClientPage;saveState();setTimeout(()=>toast('La página del cliente ha cambiado de dirección (GitHub). Manda a tus clientes el enlace nuevo de su plan.'),800);}
  // Enlace de revisión de un toque (…/#JRREG.código): abre la importación con el registro ya cargado.
  const openFromLink=()=>{const h=decodeURIComponent(location.hash||'');if(h.includes(JRCodec.LOG_PREFIX)){history.replaceState(null,'',location.pathname+location.search);setTimeout(()=>openImportModal(h),0);}};
  window.addEventListener('hashchange',openFromLink);setTimeout(openFromLink,0);
  if($('#today-chip'))$('#today-chip').textContent=new Intl.DateTimeFormat('es-ES',{dateStyle:'full'}).format(new Date());
  if(window.JR_LOGO_SVG)$$('[data-logo]').forEach(el=>{el.innerHTML=window.JR_LOGO_SVG;});
  // App instalable y con funcionamiento sin conexión cuando se abre desde internet (no aplica al abrir el archivo local).
  if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(err=>console.warn('Sin modo sin conexión:',err));
  $('#opt-quick').checked=state.settings.planQuick!==false;$('#opt-recipes').checked=state.settings.planRecipes!==false;if($('#opt-norepeat'))$('#opt-norepeat').checked=state.settings.planNoRepeat!==false;
  bindEvents();updateMetrics();renderDashboard();renderClients();renderFoods();renderStructureEditor();refreshPlannerClientSelect();renderTemplatePicker();
}
/* 1.20.1 · Aviso de versión nueva: compara la versión que se está usando con la publicada (CACHE de sw.js, pedida sin caché).
   Si hay una más reciente, ofrece actualizar con un toque (borra solo la caché del modo sin conexión; los datos no se tocan). */
const runningVersion=()=>(String($('.sidebar-version')?.textContent||'').match(/(\d+\.\d+\.\d+)/)||[])[1]||'';
const newerVersion=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0);}return false;};
async function forceUpdate(){try{if(navigator.serviceWorker){const regs=await navigator.serviceWorker.getRegistrations();await Promise.all(regs.map(r=>r.unregister()));}if(window.caches){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)));}}catch(e){}location.replace(location.pathname+'?v='+Date.now());}
let lastVersionCheck=0;
async function checkForUpdate(){
  if(!/^https?:$/.test(location.protocol)||Date.now()-lastVersionCheck<5*60*1000)return;lastVersionCheck=Date.now();
  try{const r=await fetch('sw.js?check='+Date.now(),{cache:'no-store'});if(!r.ok)return;const pub=((await r.text()).match(/jr-nutricion-(\d+\.\d+\.\d+)/)||[])[1];const cur=runningVersion();
    if(!pub||!cur||!newerVersion(pub,cur)||$('#update-banner'))return;
    const box=document.createElement('div');box.id='update-banner';box.className='update-banner';box.setAttribute('role','status');
    box.innerHTML=`<span>✨ Hay una versión nueva de la app (<strong>${escapeHtml(pub)}</strong>; estás usando la ${escapeHtml(cur)}).</span><button type="button" class="btn btn-primary">Actualizar ahora</button>`;
    box.querySelector('button').addEventListener('click',forceUpdate);document.body.append(box);
  }catch(e){}
}
window.addEventListener('load',()=>setTimeout(checkForUpdate,1500));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkForUpdate();});
try{init();}catch(err){console.error(err);showFatal(`${err.message}${err.stack?` · ${String(err.stack).split('\n')[1]||''}`:''}`);}
