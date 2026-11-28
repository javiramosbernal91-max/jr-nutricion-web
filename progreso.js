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
    for(let v=lo; v<=hi+step/2; v+=step) ticks.push(Number(v.toFixed(6))||0);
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
    hit.addEventListener('pointermove',move); hit.addEventListener('pointerdown',move); hit.addEventListener('pointerleave',ev=>{ if(ev.pointerType==='mouse') leave(); });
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


  /* ================= 1.17.0 · Más gráficas (compartido por la app y la página del cliente) =================
     Paleta categórica de 3 colores de la marca, validada sobre el fondo #141230 con el validador de paletas
     (todas las parejas, daltonismo incluido): cian, naranja y violeta. Nunca más de 3 series por gráfica.
     Una sola escala Y por gráfica; leyenda si hay 2 o más series; tooltip en todas; tabla «Ver datos» debajo. */
  const PAL = ['#06a0b3','#e76624','#9887ef'];
  const DAY = 86400000;
  const el = (tag, cls, text) => { const n=document.createElement(tag); if(cls) n.className=cls; if(text!==undefined) n.textContent=text; return n; };
  const widthOf = c => Math.max(300, Math.min(760, Math.round(c.clientWidth || (c.parentElement&&c.parentElement.clientWidth) || 640)));
  const isoDayOf = s => Date.parse(`${s}T00:00:00Z`)/DAY;
  const mondayOf = s => { const d=isoDayOf(s); const wd=(new Date(d*DAY).getUTCDay()+6)%7; return d-wd; };
  const dayLabel = d => new Date(d*DAY).toLocaleDateString('es-ES',{day:'numeric',month:'short',timeZone:'UTC'});

  function card(container, title, sub){
    const c=el('div','pc-card'); const h=el('h4','pc-title',title); c.append(h);
    if(sub) c.append(el('p','pc-sub',sub));
    container.append(c); return c;
  }
  function legend(items){
    const l=el('div','pc-legend');
    items.forEach(it=>{ const s=el('span','pc-key'); const sw=el('i','pc-swatch'); sw.style.background=it.color; if(it.line) sw.classList.add('line'); s.append(sw, document.createTextNode(it.label)); l.append(s); });
    return l;
  }
  function dataTable(head, rows){
    const d=el('details','pc-table'); d.append(el('summary',null,'Ver datos'));
    const wrap=el('div','pc-table-wrap'); const t=el('table'); const tr=el('tr'); head.forEach(h=>tr.append(el('th',null,h))); const th=el('thead'); th.append(tr); t.append(th);
    const tb=el('tbody'); rows.forEach(r=>{ const x=el('tr'); r.forEach(v=>x.append(el('td',null,v))); tb.append(x); }); t.append(tb); wrap.append(t); d.append(wrap); return d;
  }
  function tooltipLayer(svg, W, H){
    const tip=el('div','pc-tooltip'); tip.hidden=true; const wrap=el('div','pc-wrap'); wrap.append(svg, tip);
    const show=(lines, x, y)=>{ tip.textContent=''; lines.forEach((ln,i)=>{ if(i) tip.append(document.createElement('br')); if(i===0){ const s=el('strong',null,ln); tip.append(s);} else tip.append(ln); });
      tip.hidden=false; const r=svg.getBoundingClientRect(); const left=x/W*r.width; tip.style.left=`${Math.min(Math.max(left,80),r.width-80)}px`; tip.style.top=`${y/H*r.height}px`; };
    return {wrap, show, hide:()=>{ tip.hidden=true; }};
  }
  // Barra con 4 px redondeados solo en el extremo del dato y apoyada en la línea base.
  function barPath(x, w, y0, y1){
    const r=Math.min(4, w/2, Math.abs(y1-y0)); if(Math.abs(y1-y0)<0.5) return `M${x},${y0}h${w}`;
    if(y1<y0) return `M${x},${y0}V${y1+r}Q${x},${y1} ${x+r},${y1}H${x+w-r}Q${x+w},${y1} ${x+w},${y1+r}V${y0}Z`;
    return `M${x},${y0}V${y1-r}Q${x},${y1} ${x+r},${y1}H${x+w-r}Q${x+w},${y1} ${x+w},${y1-r}V${y0}Z`;
  }
  function hbarPath(x0, x1, y, h){
    const r=Math.min(4, h/2, Math.abs(x1-x0)); if(Math.abs(x1-x0)<0.5) return `M${x0},${y}v${h}`;
    if(x1>x0) return `M${x0},${y}H${x1-r}Q${x1},${y} ${x1},${y+r}V${y+h-r}Q${x1},${y+h} ${x1-r},${y+h}H${x0}Z`;
    return `M${x0},${y}H${x1+r}Q${x1},${y} ${x1},${y+r}V${y+h-r}Q${x1},${y+h} ${x1+r},${y+h}H${x0}Z`;
  }

  /* Líneas en el tiempo (1-3 series, una sola escala). series: [{label,color,points:[{t,v}],dots,line,tip}] */
  function lineChart(container, cfg){
    const W=widthOf(container), H=cfg.height||220, m={t:14,r:cfg.labelRight===false?14:66,b:28,l:40}, surface=cfg.surface||'#141230';
    const series=cfg.series.filter(s=>s.points.length); if(!series.length) return;
    const all=series.flatMap(s=>s.points); const ts=all.map(p=>p.t);
    const refs=(cfg.refLines||[]).filter(r=>Number.isFinite(r.v));
    let vals=[...all.map(p=>p.v), ...refs.map(r=>r.v)]; if(cfg.band) vals.push(cfg.band.lo, cfg.band.hi);
    let lo,hi,ticks;
    if(cfg.domain){ [lo,hi]=cfg.domain; ticks=cfg.ticks||niceTicks(lo,hi).ticks; }
    else { const pad=(Math.max(...vals)-Math.min(...vals))*0.12||1; ({lo,hi,ticks}=niceTicks(Math.min(...vals)-pad, Math.max(...vals)+pad)); }
    let t0=Math.min(...ts), t1=Math.max(...ts); if(t0===t1){ t0-=3*DAY; t1+=3*DAY; }
    const x=t=>m.l+(t-t0)/(t1-t0)*(W-m.l-m.r), y=v=>m.t+(1-(v-lo)/(hi-lo))*(H-m.t-m.b);
    const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,class:'progress-chart',role:'img','aria-label':cfg.aria||cfg.title||''});
    if(cfg.band){ svg.append(node('rect',{x:m.l,y:y(cfg.band.hi),width:W-m.l-m.r,height:Math.max(1,y(cfg.band.lo)-y(cfg.band.hi)),class:'pc-band'})); if(cfg.band.label) svg.append(node('text',{x:m.l+6,y:y(cfg.band.hi)+13,class:'pc-band-label'},cfg.band.label)); }
    const grid=node('g',{class:'pc-grid'}); ticks.forEach(v=>{ grid.append(node('line',{x1:m.l,x2:W-m.r,y1:y(v),y2:y(v)})); grid.append(node('text',{x:m.l-7,y:y(v)+4,'text-anchor':'end',class:'pc-axis'},(cfg.fmtTick||fmt1)(v))); }); svg.append(grid);
    if(cfg.zero && lo<0 && hi>0) svg.append(node('line',{x1:m.l,x2:W-m.r,y1:y(0),y2:y(0),class:'pc-baseline'}));
    const xt=[t0, t1]; if(t1-t0>20*DAY) xt.splice(1,0,(t0+t1)/2);
    xt.forEach((t,i)=>svg.append(node('text',{x:x(t),y:H-8,'text-anchor':i===0?'start':i===xt.length-1?'end':'middle',class:'pc-axis'},dateShort(t))));
    refs.forEach(r=>{ svg.append(node('line',{x1:m.l,x2:W-m.r,y1:y(r.v),y2:y(r.v),class:'pc-ref'})); svg.append(node('text',{x:W-m.r+5,y:y(r.v)+4,class:'pc-ref-label'},r.label)); });
    series.forEach(s=>{
      const pts=[...s.points].sort((a,b)=>a.t-b.t);
      if(s.line!==false && pts.length>1){ const d=pts.map((p,i)=>`${i?'L':'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(''); svg.append(node('path',{d,fill:'none',stroke:s.color,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'})); }
      if(s.dots!==false) pts.forEach(p=>svg.append(node('circle',{cx:x(p.t),cy:y(p.v),r:s.small?3:4,fill:s.color,stroke:surface,'stroke-width':2,...(s.faint?{'fill-opacity':0.55}:{})})));
    });
    // Etiqueta directa solo del último valor de la serie principal.
    const main=series[cfg.mainIndex||0]; if(main && cfg.labelRight!==false){ const lp=[...main.points].sort((a,b)=>a.t-b.t).at(-1); svg.append(node('text',{x:x(lp.t)+8,y:y(lp.v)+4,class:'pc-label'},`${(cfg.fmtV||fmt1)(lp.v)}${cfg.unit?` ${cfg.unit}`:''}`)); }
    const hover=node('g',{class:'pc-hover'}); hover.style.display='none'; const guide=node('line',{y1:m.t,y2:H-m.b,class:'pc-crosshair'}); hover.append(guide); svg.append(hover);
    const hit=node('rect',{x:m.l,y:0,width:W-m.l-m.r,height:H,fill:'transparent'}); svg.append(hit);
    const tl=tooltipLayer(svg,W,H); const times=[...new Set(ts)].sort((a,b)=>a-b);
    const move=ev=>{ const r=svg.getBoundingClientRect(); const px=(ev.clientX-r.left)/r.width*W; let best=times[0]; times.forEach(t=>{ if(Math.abs(x(t)-px)<Math.abs(x(best)-px)) best=t; });
      hover.style.display=''; guide.setAttribute('x1',x(best)); guide.setAttribute('x2',x(best));
      const lines=[cfg.tipDate?cfg.tipDate(best):dateLong(best)]; let topV=null;
      series.forEach(s=>{ let p=s.points.find(q=>Math.abs(q.t-best)<DAY/2);
        // Las líneas continuas (media, plan) se interpolan en la fecha señalada; los puntos sueltos solo si coinciden.
        if(!p && s.dots===false){ const sp=[...s.points].sort((a,b)=>a.t-b.t); const i=sp.findIndex(q=>q.t>best); if(i>0){ const a=sp[i-1], b=sp[i]; p={t:best, v:a.v+(b.v-a.v)*(best-a.t)/(b.t-a.t)}; } }
        if(p){ lines.push(`${s.label}: ${(s.fmtV||cfg.fmtV||fmt1)(p.v)}${cfg.unit?` ${cfg.unit}`:''}${s.tip?s.tip(p):''}`); topV=topV===null?p.v:Math.max(topV,p.v);} });
      tl.show(lines, x(best), y(topV===null?hi:topV)); };
    hit.addEventListener('pointermove',move); hit.addEventListener('pointerdown',move); hit.addEventListener('pointerleave',ev=>{ if(ev.pointerType!=='mouse') return; hover.style.display='none'; tl.hide(); });
    if(series.length>1) container.append(legend(series.map(s=>({label:s.label,color:s.color,line:s.line!==false&&s.dots===false}))));
    container.append(tl.wrap);
  }

  /* Barras verticales por categoría (semanas…). bars: [{label,v,tip,color}] · band opcional {lo,hi,label}. */
  function barChart(container, cfg){
    const bars=cfg.bars; if(!bars.length) return;
    const W=widthOf(container), H=cfg.height||200, m={t:14,r:12,b:28,l:40};
    let vals=[0,...bars.map(b=>b.v)]; if(cfg.band) vals.push(cfg.band.lo,cfg.band.hi);
    let lo,hi,ticks; if(cfg.domain){ [lo,hi]=cfg.domain; ticks=cfg.ticks||niceTicks(lo,hi).ticks; } else ({lo,hi,ticks}=niceTicks(Math.min(...vals), Math.max(...vals)));
    const y=v=>m.t+(1-(v-lo)/(hi-lo))*(H-m.t-m.b); const slot=(W-m.l-m.r)/bars.length; const bw=Math.max(4,Math.min(34,slot*0.62));
    const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,class:'progress-chart',role:'img','aria-label':cfg.aria||''});
    if(cfg.band){ svg.append(node('rect',{x:m.l,y:y(cfg.band.hi),width:W-m.l-m.r,height:Math.max(1,y(cfg.band.lo)-y(cfg.band.hi)),class:'pc-band'})); if(cfg.band.label) svg.append(node('text',{x:W-m.r-6,y:y(cfg.band.hi)+13,'text-anchor':'end',class:'pc-band-label'},cfg.band.label)); }
    const grid=node('g',{class:'pc-grid'}); ticks.forEach(v=>{ grid.append(node('line',{x1:m.l,x2:W-m.r,y1:y(v),y2:y(v)})); grid.append(node('text',{x:m.l-7,y:y(v)+4,'text-anchor':'end',class:'pc-axis'},(cfg.fmtTick||fmt1)(v))); }); svg.append(grid);
    const y0=y(Math.max(lo,Math.min(0,hi)));
    bars.forEach((b,i)=>{ const cx=m.l+slot*i+slot/2; svg.append(node('path',{d:barPath(cx-bw/2,bw,y0,y(b.v)),fill:b.color||cfg.color||PAL[0]})); });
    svg.append(node('line',{x1:m.l,x2:W-m.r,y1:y0,y2:y0,class:'pc-baseline'}));
    const every=Math.ceil(bars.length/(W<420?5:8));
    bars.forEach((b,i)=>{ if(i%every===0) svg.append(node('text',{x:m.l+slot*i+slot/2,y:H-8,'text-anchor':'middle',class:'pc-axis'},b.label)); });
    const tl=tooltipLayer(svg,W,H); const hl=node('rect',{class:'pc-colhover',y:m.t,height:H-m.t-m.b,width:slot}); hl.style.display='none'; svg.insertBefore(hl, svg.firstChild);
    bars.forEach((b,i)=>{ const hit=node('rect',{x:m.l+slot*i,y:0,width:slot,height:H,fill:'transparent'});
      const on=()=>{ hl.style.display=''; hl.setAttribute('x',m.l+slot*i); tl.show(b.tip||[b.label,`${(cfg.fmtV||fmt1)(b.v)}${cfg.unit?` ${cfg.unit}`:''}`], m.l+slot*i+slot/2, Math.min(y(b.v),y0)); };
      hit.addEventListener('pointerenter',on); hit.addEventListener('pointerdown',on); hit.addEventListener('pointerleave',ev=>{ if(ev.pointerType!=='mouse') return; hl.style.display='none'; tl.hide(); }); svg.append(hit); });
    if(cfg.legend) container.append(legend(cfg.legend));
    container.append(tl.wrap);
  }

  /* Barras horizontales: divergentes desde 0 (rows: [{label,v,tip,color,onClick}]) o apiladas (rows: [{label,parts:[…],tip}], keys). */
  function hbarChart(container, cfg){
    const rows=cfg.rows; if(!rows.length) return;
    const W=widthOf(container), rh=cfg.rowHeight||28, lw=Math.min(150,Math.round(W*0.32)), m={t:6,r:58,b:22,l:lw+8}, H=m.t+m.b+rows.length*rh;
    const stacked=!!cfg.keys; const tot=r=>stacked?r.parts.reduce((a,b)=>a+b,0):r.v;
    const vals=[0,...rows.map(tot)]; const {lo,hi,ticks}=cfg.domain?{lo:cfg.domain[0],hi:cfg.domain[1],ticks:niceTicks(cfg.domain[0],cfg.domain[1]).ticks}:niceTicks(Math.min(...vals),Math.max(...vals),W<420?3:4);
    const x=v=>m.l+(v-lo)/(hi-lo)*(W-m.l-m.r); const x0=x(Math.max(lo,Math.min(0,hi)));
    const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,class:'progress-chart',role:'img','aria-label':cfg.aria||''});
    const grid=node('g',{class:'pc-grid'}); ticks.forEach(v=>{ grid.append(node('line',{x1:x(v),x2:x(v),y1:m.t,y2:H-m.b})); grid.append(node('text',{x:x(v),y:H-6,'text-anchor':'middle',class:'pc-axis'},(cfg.fmtTick||fmt1)(v))); }); svg.append(grid);
    const tl=tooltipLayer(svg,W,H);
    rows.forEach((r,i)=>{ const yy=m.t+i*rh, bh=Math.min(16,rh-10), by=yy+(rh-bh)/2;
      const maxc=Math.max(6,Math.floor(lw/6.6)); const name=r.label.length>maxc?`${r.label.slice(0,maxc-1)}…`:r.label;
      svg.append(node('text',{x:lw,y:by+bh/2+4,'text-anchor':'end',class:'pc-axis pc-rowlabel'},name));
      if(stacked){ let acc=0; r.parts.forEach((v,k)=>{ if(!(v>0)) return; const a=x(acc), b=x(acc+v); const last=r.parts.slice(k+1).every(z=>!(z>0));
          const d=last?hbarPath(a,b,by,bh):`M${a},${by}H${b}V${by+bh}H${a}Z`; svg.append(node('path',{d,fill:cfg.keys[k].color,stroke:cfg.surface||'#141230','stroke-width':k?2:0})); acc+=v; }); }
      else svg.append(node('path',{d:hbarPath(x0,x(r.v),by,bh),fill:r.color||PAL[0]}));
      const end=stacked?x(tot(r)):x(r.v);
      svg.append(node('text',{x:(!stacked&&r.v<0?x0:end)+6,y:by+bh/2+4,'text-anchor':'start',class:'pc-label'},r.valueLabel||`${(cfg.fmtV||fmt1)(tot(r))}${cfg.unit?` ${cfg.unit}`:''}`));
      const hit=node('rect',{x:0,y:yy,width:W,height:rh,fill:'transparent',class:r.onClick?'pc-click':''});
      const on=()=>tl.show(r.tip||[r.label,`${(cfg.fmtV||fmt1)(tot(r))}${cfg.unit?` ${cfg.unit}`:''}`], Math.max(end,x0), by);
      hit.addEventListener('pointerenter',on); hit.addEventListener('pointerleave',ev=>ev.pointerType==='mouse'&&tl.hide()); if(r.onClick) hit.addEventListener('click',r.onClick); else hit.addEventListener('pointerdown',on);
      svg.append(hit); });
    if(!stacked && lo<0) svg.append(node('line',{x1:x0,x2:x0,y1:m.t,y2:H-m.b,class:'pc-baseline'}));
    if(cfg.keys) container.append(legend(cfg.keys)); else if(cfg.legend) container.append(legend(cfg.legend));
    container.append(tl.wrap);
  }

  /* ---------- Cálculos a partir de los registros ---------- */
  const PCT = {1:25, 2:50, 3:75, 4:90, 5:100};
  function normEntries(entries){
    return (entries||[]).map(e=>({date:e.date||e.d, time:/^\d{2}:\d{2}$/.test(String(e.time||e.t||''))?String(e.time||e.t):'12:00', w:typeof e.weight==='number'?e.weight:(typeof e.w==='number'?e.w:null), m:e.measures||e.m||{}, q:e.checkin||e.q||null}))
      .filter(e=>/^\d{4}-\d{2}-\d{2}$/.test(e.date)).map(e=>({...e, t:new Date(`${e.date}T${e.time}:00`).getTime()})).sort((a,b)=>a.t-b.t);
  }
  function weeklyMeans(ws){ const by=new Map(); ws.forEach(e=>{ const k=mondayOf(e.date); const c=by.get(k)||{s:0,n:0}; c.s+=e.w; c.n++; by.set(k,c); }); return [...by.entries()].sort((a,b)=>a[0]-b[0]).map(([k,c])=>({k, v:c.s/c.n, n:c.n})); }

  /* Panel de gráficas del cliente. data: {entries, offplan:[{date|d}], plans:[{t,kcal,label}], cut:{schedule:[{date,weight}],start,startWeight,target}, rateBand:{lo,hi,label}, who:'coach'|'client'} */
  function renderInsights(container, data){
    container.textContent='';
    const E=normEntries(data.entries); const ws=E.filter(e=>e.w!==null); const you=data.who==='client';
    let made=0;
    // 1) Peso y tendencia
    if(ws.length>=2){
      const c=card(container,'⚖️ Peso y tendencia', you?'Cada punto es un pesaje; la línea es la media de los últimos 7 días, que quita el ruido del día a día.':'Puntos: pesajes. Línea: media móvil de 7 días (tendencia sin el ruido diario).');
      const avg=ws.map(e=>{ const win=ws.filter(z=>z.t<=e.t&&z.t>e.t-7*DAY); return {t:e.t, v:win.reduce((a,z)=>a+z.w,0)/win.length}; });
      const series=[{label:'Pesaje',color:PAL[0],points:ws.map(e=>({t:e.t,v:e.w})),line:false,small:true,faint:true},{label:'Media 7 días',color:PAL[1],points:avg,dots:false}];
      if(data.cut && Array.isArray(data.cut.schedule) && data.cut.schedule.length){ const st=Date.parse(`${data.cut.start}T12:00:00`); series.push({label:'Plan del corte',color:PAL[2],dots:false,points:[{t:st,v:data.cut.startWeight},...data.cut.schedule.map(s=>({t:Date.parse(`${s.date}T12:00:00`),v:s.weight}))].filter(p=>Number.isFinite(p.t)&&Number.isFinite(p.v))}); }
      lineChart(c,{series,unit:'kg',mainIndex:1,refLines:data.cut&&data.cut.target?[{v:data.cut.target,label:`${fmt1(data.cut.target)} kg`}]:[],aria:`Peso: ${ws.length} pesajes, último ${fmt1(ws.at(-1).w)} kg`});
      c.append(dataTable(['Fecha','Peso (kg)','Media 7 días (kg)'], ws.map((e,i)=>[dateLong(e.t),fmt1(e.w),fmt1(avg[i].v)]).reverse()));
      made++;
    }
    // 2) Ritmo semanal
    const wk=weeklyMeans(ws);
    if(wk.length>=2){
      const rates=[]; for(let i=1;i<wk.length;i++){ const gap=(wk[i].k-wk[i-1].k)/7; if(gap<1||gap>4) continue; rates.push({k:wk[i].k, v:(wk[i].v-wk[i-1].v)/wk[i-1].v*100/gap, kg:(wk[i].v-wk[i-1].v)/gap}); }
      const last=rates.slice(-12);
      if(last.length){
        const c=card(container,'📉 Ritmo semanal', 'Cambio de la media de peso de cada semana respecto a la anterior, en % del peso corporal.'+(data.rateBand?' La franja es el rango objetivo.':''));
        const band=data.rateBand?{lo:data.rateBand.lo,hi:data.rateBand.hi,label:data.rateBand.label||'Rango objetivo'}:null;
        barChart(c,{bars:last.map(r=>({label:dayLabel(r.k),v:r.v,color:r.v<0?PAL[0]:PAL[1],tip:[`Semana del ${dayLabel(r.k)}`,`${r.v>0?'+':''}${fmt1(r.v)} % por semana`,`${r.kg>0?'+':''}${fmt1(r.kg)} kg`]})),band,unit:'%',fmtTick:v=>`${fmt1(v)}`,legend:[{label:'Baja',color:PAL[0]},{label:'Sube',color:PAL[1]}],aria:'Ritmo semanal de cambio de peso'});
        c.append(dataTable(['Semana','% por semana','kg por semana'], last.map(r=>[dayLabel(r.k),`${r.v>0?'+':''}${fmt1(r.v)} %`,`${r.kg>0?'+':''}${fmt1(r.kg)}`]).reverse()));
        made++;
      }
    }
    // 3) Perímetros: cambio desde el primer registro
    const keys=Object.keys(MEASURES).filter(k=>E.filter(e=>typeof e.m[k]==='number').length>=2);
    if(keys.length){
      const c=card(container,'📏 Perímetros: cambio desde el inicio', 'Centímetros ganados o perdidos respecto a la primera medición de cada perímetro. Se comparan hasta 3 a la vez.');
      const chips=el('div','pc-chips'); const area=el('div'); let sel=keys.slice(0,3);
      const draw=()=>{ area.textContent=''; [...chips.children].forEach(b=>{ const on=sel.includes(b.dataset.key); b.classList.toggle('active',on); b.setAttribute('aria-pressed',String(on)); });
        const series=sel.map((k,i)=>{ const pts=E.filter(e=>typeof e.m[k]==='number'); const f=pts[0].m[k]; return {label:MEASURES[k],color:PAL[i],points:pts.map(e=>({t:e.t,v:e.m[k]-f})),fmtV:v=>`${v>0?'+':''}${fmt1(v)}`}; });
        lineChart(area,{series,unit:'cm',zero:true,fmtTick:v=>`${v>0?'+':''}${fmt1(v)}`,fmtV:v=>`${v>0?'+':''}${fmt1(v)}`,aria:'Cambio de perímetros en cm desde la primera medición'});
        area.append(dataTable(['Fecha',...sel.map(k=>`${MEASURES[k]} (cm)`)], E.filter(e=>sel.some(k=>typeof e.m[k]==='number')).map(e=>[dateLong(e.t),...sel.map(k=>typeof e.m[k]==='number'?fmt1(e.m[k]):'—')]).reverse())); };
      if(keys.length>1){ keys.forEach(k=>{ const b=el('button','pc-chip',MEASURES[k]); b.type='button'; b.dataset.key=k; b.addEventListener('click',()=>{ if(sel.includes(k)){ if(sel.length>1) sel=sel.filter(z=>z!==k); } else { sel=[...sel,k].slice(-3); } sel=keys.filter(z=>sel.includes(z)); draw(); }); chips.append(b); }); c.append(chips); }
      c.append(area); draw(); made++;
    }
    // 4) Check-in semanal
    const Q=E.filter(e=>e.q&&typeof e.q==='object');
    if(Q.length){
      const qs=[['e','Energía'],['h','Hambre'],['s','Sueño']].filter(([k])=>Q.some(e=>Number(e.q[k])>0));
      if(qs.length){
        const c=card(container,'📝 Cómo se siente', you?'Tu energía, hambre y sueño en cada check-in (1 = muy bajo, 5 = muy alto).':'Energía, hambre y sueño de cada check-in (escala 1-5 que marca el cliente).');
        lineChart(c,{series:qs.map(([k,l],i)=>({label:l,color:PAL[i],points:Q.filter(e=>Number(e.q[k])>0).map(e=>({t:e.t,v:Number(e.q[k])})),fmtV:v=>`${fmt1(v)}/5`})),domain:[1,5],ticks:[1,2,3,4,5],labelRight:false,fmtTick:v=>String(v),aria:'Check-in: energía, hambre y sueño de 1 a 5'});
        c.append(dataTable(['Fecha',...qs.map(([,l])=>l)], Q.map(e=>[dateLong(e.t),...qs.map(([k])=>Number(e.q[k])>0?`${e.q[k]}/5`:'—')]).reverse()));
        made++;
      }
      const A=Q.filter(e=>PCT[e.q.c]).slice(-12);
      if(A.length){
        const c=card(container,'✅ Cumplimiento del plan', you?'Lo que has seguido el plan cada semana, según tus check-in.':'Porcentaje del plan que el cliente dice haber seguido en cada check-in (estimación suya).');
        barChart(c,{bars:A.map(e=>({label:dateShort(e.t),v:PCT[e.q.c],tip:[dateLong(e.t),`${e.q.c===1?'≤ ':''}${PCT[e.q.c]} % del plan`]})),domain:[0,100],ticks:[0,25,50,75,100],unit:'%',fmtTick:v=>`${v}`,aria:'Cumplimiento del plan por check-in'});
        made++;
      }
    }
    // 5) Comidas fuera del plan por semana
    const X=(data.offplan||[]).map(o=>o&&(o.date||o.d)).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d)));
    if(X.length){
      const nowK=mondayOf(new Date().toISOString().slice(0,10)); const firstK=Math.max(Math.min(...X.map(mondayOf)), nowK-11*7);
      const bars=[]; for(let k=firstK;k<=nowK;k+=7){ const n=X.filter(d=>mondayOf(d)===k).length; bars.push({label:dayLabel(k),v:n,color:PAL[1],tip:[`Semana del ${dayLabel(k)}`,`${n} comida(s) fuera del plan`]}); }
      const c=card(container,'🍔 Comidas fuera del plan', you?'Las que has apuntado cada semana.':'Comidas fuera del plan que ha apuntado el cliente, por semana.');
      const mx=Math.max(2,...bars.map(b=>b.v)); barChart(c,{bars,domain:[0,mx],ticks:[...Array(mx+1).keys()].filter(v=>mx<=6||v%2===0),fmtTick:v=>String(v),fmtV:v=>String(v),aria:'Comidas fuera del plan por semana'});
      made++;
    }
    // 6) Calorías de los planes
    const P=(data.plans||[]).filter(p=>Number(p.kcal)>0&&Number.isFinite(p.t)).sort((a,b)=>a.t-b.t);
    if(P.length>=2){
      const c=card(container,'🔥 Calorías de sus planes', 'Objetivo diario de kcal de cada plan que le has hecho (si tiene días de entreno y descanso, el primero).');
      lineChart(c,{series:[{label:'kcal del plan',color:PAL[2],points:P.map(p=>({t:p.t,v:p.kcal})),tip:p=>{ const x=P.find(z=>z.t===p.t); return x&&x.label?` · ${x.label}`:''; }}],unit:'kcal',fmtV:v=>new Intl.NumberFormat('es-ES').format(Math.round(v)),fmtTick:v=>new Intl.NumberFormat('es-ES').format(v),aria:'kcal objetivo de cada plan'});
      made++;
    }
    if(!made){ const p=el('p',data.emptyClass||'fine', you?'Cuando tengas al menos 2 registros, aquí verás tus gráficas.':'Cuando haya al menos 2 registros (o check-in, comidas fuera del plan o 2 planes), aquí aparecerán las gráficas.'); container.append(p); }
    return made;
  }

  global.JRProgress = {MEASURES, seriesFrom, renderChart, renderProgress, renderGuide, GUIDE, PAL, lineChart, barChart, hbarChart, renderInsights};
})(window);
