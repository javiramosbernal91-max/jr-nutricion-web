'use strict';
/* JR Training Performance · Progreso (compartido por la app y la página del cliente)
   - Gráfica de evolución en SVG sin dependencias: una serie por gráfica (peso o un perímetro),
     línea de 2 px, marcadores con anillo del color de fondo, rejilla tenue, etiqueta solo en el último valor
     y tooltip con línea guía al pasar el ratón o el dedo. Los valores completos están en la tabla de registros.
   - Guía de cómo pesarse y medirse.
   El color de la línea se valida contra el fondo oscuro (#141230) con el validador de paletas. */
(function(global){
  const MEASURES = {waist:'Cintura', hip:'Cadera', chest:'Pecho', arm:'Brazo (relajado)', thigh:'Muslo', calf:'Gemelo'};
  const SVGNS = 'http://www.w3.org/2000/svg';
  const fmt1 = n => new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(n);
  const dateShort = t => new Date(t).toLocaleDateString('es-ES',{day:'numeric',month:'short'});
  const dateLong = t => { const d=new Date(t); const base=d.toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'}); return (d.getHours()===12&&d.getMinutes()===0)?base:`${base} · ${d.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}`; };
  const node = (tag, attrs={}, text) => { const n=document.createElementNS(SVGNS,tag); for(const k in attrs) n.setAttribute(k,attrs[k]); if(text!==undefined) n.textContent=text; return n; };

  /* Series disponibles a partir de registros {date|d, weight|w, measures|m}. */
  function seriesFrom(entries){
    const norm = (entries||[]).map(e=>({date:e.date||e.d, time:/^\d{2}:\d{2}$/.test(String(e.time||e.t||''))?String(e.time||e.t):'12:00', weight:typeof e.weight==='number'?e.weight:(typeof e.w==='number'?e.w:null), m:(e.measures||e.m||{})}))
      .filter(e=>/^\d{4}-\d{2}-\d{2}$/.test(e.date)).sort((a,b)=>`${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
    const out = [];
    const make = (key,label,unit,get)=>{ const pts=norm.map(e=>({t:new Date(`${e.date}T${e.time}:00`).getTime(),v:get(e)})).filter(p=>typeof p.v==='number'&&Number.isFinite(p.v)); if(pts.length) out.push({key,label,unit,points:pts}); };
    make('weight','Peso','kg',e=>e.weight);
    Object.keys(MEASURES).forEach(k=>make(k,MEASURES[k],'cm',e=>typeof e.m[k]==='number'?e.m[k]:null));
    return out;
  }

  function niceTicks(min,max,count=4){
    if(min===max){ min-=1; max+=1; }
    const span=max-min, raw=span/count, mag=Math.pow(10,Math.floor(Math.log10(raw)));
    const step=[1,2,2.5,5,10].map(s=>s*mag).find(s=>span/s<=count)||10*mag;
    const lo=Math.floor(min/step)*step, hi=Math.ceil(max/step)*step, ticks=[];
    for(let v=lo; v<=hi+step/2; v+=step) ticks.push(Number(v.toFixed(6)));
    return {lo,hi,ticks};
  }

  /* Dibuja la gráfica de una serie dentro de `container` (se vacía). */
  function renderChart(container, series, opts={}){
    container.textContent='';
    const color = opts.color || '#06a0b3', surface = opts.surface || '#141230';
    const W=640, H=240, m={t:18,r:64,b:30,l:44};
    const pts=series.points;
    const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,class:'progress-chart',role:'img','aria-label':`${series.label}: ${pts.length} registro(s); último ${fmt1(pts.at(-1).v)} ${series.unit}`});
    const refs=(opts.refLines||[]).filter(r=>Number.isFinite(r.v));
    const vals=[...pts.map(p=>p.v),...refs.map(r=>r.v)]; const pad=(Math.max(...vals)-Math.min(...vals))*0.15||1;
    const {lo,hi,ticks}=niceTicks(Math.min(...vals)-pad, Math.max(...vals)+pad);
    let t0=pts[0].t, t1=pts.at(-1).t; if(t0===t1){ t0-=86400000*3; t1+=86400000*3; }
    const x=t=>m.l+(t-t0)/(t1-t0)*(W-m.l-m.r), y=v=>m.t+(1-(v-lo)/(hi-lo))*(H-m.t-m.b);
    // rejilla y eje Y
    const grid=node('g',{class:'pc-grid'});
    ticks.forEach(v=>{ grid.append(node('line',{x1:m.l,x2:W-m.r,y1:y(v),y2:y(v)})); grid.append(node('text',{x:m.l-8,y:y(v)+4,'text-anchor':'end',class:'pc-axis'},fmt1(v))); });
    svg.append(grid);
    // eje X: primera, última y alguna intermedia
    const xt=[pts[0].t]; if(pts.length>2) xt.push(pts[Math.floor(pts.length/2)].t); if(pts.length>1) xt.push(pts.at(-1).t);
    [...new Set(xt)].forEach((t,i,arr)=>svg.append(node('text',{x:x(t),y:H-8,'text-anchor':i===0&&arr.length>1?'start':(i===arr.length-1&&arr.length>1?'end':'middle'),class:'pc-axis'},dateShort(t))));
    // líneas de referencia (p. ej. peso de la categoría): discontinuas no, línea fina con etiqueta
    refs.forEach(r=>{ svg.append(node('line',{x1:m.l,x2:W-m.r,y1:y(r.v),y2:y(r.v),class:'pc-ref'})); svg.append(node('text',{x:W-m.r+6,y:y(r.v)+4,class:'pc-ref-label'},r.label)); });
    // área (lavado ~10 %) y línea de 2 px
    const d=pts.map((p,i)=>`${i?'L':'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    if(pts.length>1){
      svg.append(node('path',{d:`${d}L${x(pts.at(-1).t).toFixed(1)},${H-m.b}L${x(pts[0].t).toFixed(1)},${H-m.b}Z`,fill:color,'fill-opacity':0.1}));
      svg.append(node('path',{d,fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));
    }
    // marcadores r=4 con anillo de 2 px del color de fondo
    pts.forEach(p=>svg.append(node('circle',{cx:x(p.t),cy:y(p.v),r:4,fill:color,stroke:surface,'stroke-width':2})));
    // etiqueta directa solo en el último valor
    const last=pts.at(-1);
    svg.append(node('text',{x:x(last.t)+10,y:y(last.v)+4,class:'pc-label'},`${fmt1(last.v)} ${series.unit}`));
    // capa interactiva: línea guía + tooltip del punto más cercano
    const hover=node('g',{class:'pc-hover'}); hover.style.display='none'; // vía CSSOM: compatible con la CSP de la página del cliente
    const guide=node('line',{y1:m.t,y2:H-m.b,class:'pc-crosshair'});
    const ring=node('circle',{r:7,fill:'none',stroke:color,'stroke-width':2});
    hover.append(guide,ring); svg.append(hover);
    const hit=node('rect',{x:m.l,y:0,width:W-m.l-m.r,height:H,fill:'transparent'}); svg.append(hit);
    const tip=document.createElement('div'); tip.className='pc-tooltip'; tip.hidden=true;
    const wrap=document.createElement('div'); wrap.className='pc-wrap'; wrap.append(svg,tip);
    const move=ev=>{
      const r=svg.getBoundingClientRect(); const px=(ev.clientX-r.left)/r.width*W;
      let best=pts[0]; pts.forEach(p=>{ if(Math.abs(x(p.t)-px)<Math.abs(x(best.t)-px)) best=p; });
      hover.style.display=''; guide.setAttribute('x1',x(best.t)); guide.setAttribute('x2',x(best.t)); ring.setAttribute('cx',x(best.t)); ring.setAttribute('cy',y(best.v));
      const i=pts.indexOf(best), prev=i>0?pts[i-1]:null;
      tip.innerHTML=''; const strong=document.createElement('strong'); strong.textContent=`${fmt1(best.v)} ${series.unit}`;
      tip.append(strong, document.createElement('br'), dateLong(best.t));
      if(prev){ const dlt=best.v-prev.v; tip.append(document.createElement('br'), `${dlt>0?'+':''}${fmt1(dlt)} ${series.unit} respecto al anterior`); }
      tip.hidden=false;
      const left=x(best.t)/W*r.width; tip.style.left=`${Math.min(Math.max(left,70),r.width-70)}px`; tip.style.top=`${y(best.v)/H*r.height}px`;
    };
    const leave=()=>{ hover.style.display='none'; tip.hidden=true; };
    hit.addEventListener('pointermove',move); hit.addEventListener('pointerdown',move); hit.addEventListener('pointerleave',leave);
    container.append(wrap);
  }

  /* Panel completo: selector de medida (chips), resumen y gráfica. */
  function renderProgress(container, entries, opts={}){
    // opts.refLines solo se aplica a la serie de peso
    container.textContent='';
    const series=seriesFrom(entries);
    if(!series.length){ const p=document.createElement('p'); p.className=opts.emptyClass||'fine'; p.textContent='Cuando haya registros, aquí verás la gráfica de tu evolución.'; container.append(p); return; }
    const chips=document.createElement('div'); chips.className='pc-chips'; chips.setAttribute('role','group'); chips.setAttribute('aria-label','Medida a mostrar');
    const head=document.createElement('div'); head.className='pc-head';
    const area=document.createElement('div');
    const show=key=>{
      const s=series.find(x=>x.key===key)||series[0];
      [...chips.children].forEach(c=>{ const on=c.dataset.key===s.key; c.classList.toggle('active',on); c.setAttribute('aria-pressed',String(on)); });
      const first=s.points[0], last=s.points.at(-1), diff=last.v-first.v;
      head.innerHTML='';
      const title=document.createElement('strong'); title.textContent=`${s.label} (${s.unit})`;
      const sub=document.createElement('span');
      sub.textContent = s.points.length>1 ? `${fmt1(last.v)} ${s.unit} · ${diff>0?'+':''}${fmt1(diff)} ${s.unit} desde el ${dateShort(first.t)} (${s.points.length} registros)` : `${fmt1(last.v)} ${s.unit} · un solo registro por ahora`;
      head.append(title, sub);
      renderChart(area, s, {...opts, refLines:s.key==='weight'?(opts.refLines||[]):[]});
    };
    series.forEach(s=>{ const b=document.createElement('button'); b.type='button'; b.className='pc-chip'; b.dataset.key=s.key; b.textContent=s.label; b.addEventListener('click',()=>show(s.key)); chips.append(b); });
    container.append(chips, head, area);
    show(opts.initial||series[0].key);
  }

  /* Guía de medición. */
  const GUIDE = {
    general: [
      'Pésate siempre en las mismas condiciones: por la mañana, en ayunas, después de ir al baño y con la misma ropa (o sin ropa).',
      'Báscula en un suelo duro y plano, siempre en el mismo sitio. Con 2-3 pesajes por semana es suficiente.',
      'El peso puede variar 1-2 kg de un día a otro por agua, sal, hidratos, digestión o ciclo menstrual. Fíjate en la tendencia de varias semanas, no en un día suelto.',
      'Perímetros una vez por semana, el mismo día y a la misma hora. De pie, relajado, sin meter tripa ni hinchar.',
      'Usa una cinta métrica flexible. Ajústala a la piel sin apretar ni hundirla, paralela al suelo. Mide dos veces y apunta la media.',
      'Mide siempre el mismo lado del cuerpo (por ejemplo, el derecho) y en el mismo punto. Si te ayuda, hazte una pequeña marca o usa una referencia (lunar, ombligo…).'
    ],
    measures: {
      waist: 'A mitad de camino entre la última costilla y el hueso de la cadera (suele quedar a la altura del ombligo o un poco por encima). Mide al final de una espiración normal, sin soplar ni meter tripa.',
      hip: 'Por la parte más ancha de los glúteos, con los pies juntos y los glúteos relajados.',
      chest: 'A la altura de los pezones, con los brazos relajados a los lados, al final de una espiración normal.',
      arm: 'Brazo colgando relajado. A mitad de camino entre el hueso del hombro y el codo.',
      thigh: 'De pie con el peso repartido en las dos piernas. A mitad de camino entre el pliegue de la ingle y la parte de arriba de la rodilla.',
      calf: 'De pie con el peso repartido. Por la parte más ancha de la pantorrilla.'
    },
    note: 'Son mediciones caseras: sirven para ver la tendencia, no son valores exactos. Lo importante es medir siempre igual.'
  };
  function renderGuide(container, keys){
    container.textContent='';
    const h=document.createElement('h3'); h.textContent='Antes de empezar'; container.append(h);
    const ul=document.createElement('ul'); GUIDE.general.forEach(t=>{ const li=document.createElement('li'); li.textContent=t; ul.append(li); }); container.append(ul);
    const list=(keys&&keys.length?keys:Object.keys(MEASURES)).filter(k=>GUIDE.measures[k]);
    if(list.length){
      const h2=document.createElement('h3'); h2.textContent='Dónde medir'; container.append(h2);
      const dl=document.createElement('dl'); list.forEach(k=>{ const dt=document.createElement('dt'); dt.textContent=MEASURES[k]; const dd=document.createElement('dd'); dd.textContent=GUIDE.measures[k]; dl.append(dt,dd); }); container.append(dl);
    }
    const p=document.createElement('p'); p.className='guide-note'; p.textContent=GUIDE.note; container.append(p);
  }

  global.JRProgress = {MEASURES, seriesFrom, renderChart, renderProgress, renderGuide, GUIDE};
})(window);
