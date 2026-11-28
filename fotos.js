'use strict';
/* JR Training Performance · Fotos de progreso (compartido por la app y la página del cliente).
   - Las fotos se guardan SOLO en este dispositivo, en IndexedDB (no en localStorage ni en ningún servidor).
   - Se reducen a 1200 px y JPEG antes de guardarlas para ocupar poco.
   - No van en la copia de seguridad JSON: son datos personales sensibles; el usuario decide si las comparte.
   Toda la interfaz se crea con DOM (sin innerHTML con datos), compatible con la CSP de la página del cliente. */
(function(global){
  const DB='jr-fotos', STORE='photos', POSES={front:'Frente', side:'Perfil', back:'Espalda', other:'Otra'};
  let dbPromise=null;
  function db(){
    if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
      if(!global.indexedDB){ reject(new Error('Este navegador no permite guardar fotos.')); return; }
      const req=indexedDB.open(DB,1);
      req.onupgradeneeded=()=>{ const s=req.result.createObjectStore(STORE,{keyPath:'id'}); s.createIndex('owner','owner'); };
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error||new Error('No se pudo abrir el almacén de fotos.'));
    });
    return dbPromise;
  }
  const tx=async(mode,fn)=>{ const d=await db(); return new Promise((resolve,reject)=>{ const t=d.transaction(STORE,mode); const out=fn(t.objectStore(STORE)); t.oncomplete=()=>resolve(out&&out.result!==undefined?out.result:out); t.onerror=()=>reject(t.error); t.onabort=()=>reject(t.error||new Error('Operación cancelada (¿sin espacio?).')); }); };
  async function list(owner){ const d=await db(); return new Promise((resolve,reject)=>{ const req=d.transaction(STORE).objectStore(STORE).index('owner').getAll(owner); req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)); req.onerror=()=>reject(req.error); }); }
  const add=rec=>tx('readwrite',s=>s.put(rec));
  const remove=id=>tx('readwrite',s=>s.delete(id));

  /* Reduce la imagen (máx. 1200 px) y la convierte a JPEG. */
  function resize(file,max=1200,quality=0.82){
    return new Promise((resolve,reject)=>{
      if(!file||!/^image\//.test(file.type)){ reject(new Error('El archivo no es una imagen.')); return; }
      const url=URL.createObjectURL(file); const img=new Image();
      img.onload=()=>{ const k=Math.min(1,max/Math.max(img.width,img.height)); const c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url);
        c.toBlob(b=>b?resolve(b):reject(new Error('No se pudo procesar la imagen.')),'image/jpeg',quality); };
      img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen (prueba con JPG o PNG).')); };
      img.src=url;
    });
  }
  const el=(tag,props={},kids=[])=>{ const n=document.createElement(tag); Object.assign(n,props); kids.forEach(k=>k!=null&&n.append(k)); return n; };
  const dateES=iso=>{ const d=new Date(`${iso}T12:00:00`); return Number.isNaN(d.getTime())?iso:d.toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'}); };
  const today=()=>{ const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); };

  async function share(rec,title){
    const file=new File([rec.blob],`progreso-${rec.date}-${rec.pose}.jpg`,{type:'image/jpeg'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file],title}); return 'shared'; }catch(e){ return 'cancel'; } }
    const a=el('a',{href:URL.createObjectURL(file),download:file.name}); document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1500); return 'downloaded';
  }

  /* Interfaz completa: añadir, galería por fecha, comparar y compartir. opts: {owner, toast, shareTitle, note} */
  function mount(container,opts){
    const urls=[]; const toast=opts.toast||(()=>{});
    const revoke=()=>{ while(urls.length) URL.revokeObjectURL(urls.pop()); };
    const urlOf=b=>{ const u=URL.createObjectURL(b); urls.push(u); return u; };
    async function render(){
      revoke(); container.textContent='';
      if(opts.note) container.append(el('p',{className:'photo-note',textContent:opts.note}));
      const pose=el('select',{className:'photo-pose','aria-label':'Tipo de foto'}); Object.entries(POSES).forEach(([k,l])=>pose.append(el('option',{value:k,textContent:l})));
      const date=el('input',{type:'date',value:today(),className:'photo-date','aria-label':'Fecha de la foto'}); date.max=today();
      const file=el('input',{type:'file',accept:'image/*',className:'photo-file',hidden:true});
      const btn=el('button',{type:'button',className:'btn btn-primary photo-add',textContent:'📷 Añadir foto'}); btn.addEventListener('click',()=>file.click());
      file.addEventListener('change',async()=>{ const f=file.files&&file.files[0]; file.value=''; if(!f) return;
        try{ const blob=await resize(f); await add({id:`${Date.now().toString(36)}${Math.random().toString(36).slice(2,7)}`,owner:opts.owner,date:date.value||today(),pose:pose.value,blob,created:Date.now()}); toast('Foto guardada en este dispositivo.'); render(); }
        catch(e){ toast(e.message||'No se pudo guardar la foto.'); } });
      container.append(el('div',{className:'photo-tools'},[pose,date,btn,file]));
      let items=[]; try{ items=await list(opts.owner); }catch(e){ container.append(el('p',{className:'photo-note',textContent:e.message})); return; }
      if(!items.length){ container.append(el('p',{className:'photo-note',textContent:'Todavía no hay fotos. Hazlas siempre con la misma luz, la misma ropa y desde el mismo sitio para poder compararlas.'})); return; }
      // comparar
      const dates=[...new Set(items.map(i=>i.date))]; const poses=[...new Set(items.map(i=>i.pose))];
      if(dates.length>1){
        const selA=el('select',{'aria-label':'Fecha de antes'}),selB=el('select',{'aria-label':'Fecha de después'}),selP=el('select',{'aria-label':'Tipo de foto a comparar'});
        dates.forEach((d,i)=>{ selA.append(el('option',{value:d,textContent:dateES(d),selected:i===dates.length-1})); selB.append(el('option',{value:d,textContent:dateES(d),selected:i===0})); });
        poses.forEach(p=>selP.append(el('option',{value:p,textContent:POSES[p]||p})));
        const view=el('div',{className:'photo-compare-view'});
        const draw=()=>{ view.textContent=''; [selA.value,selB.value].forEach((d,k)=>{ const r=items.find(i=>i.date===d&&i.pose===selP.value); view.append(el('figure',{},[r?el('img',{src:urlOf(r.blob),alt:`${POSES[r.pose]} ${dateES(d)}`}):el('div',{className:'photo-missing',textContent:'Sin foto de este tipo'}),el('figcaption',{textContent:`${k?'Después':'Antes'} · ${dateES(d)}`})])); }); };
        [selA,selB,selP].forEach(s=>s.addEventListener('change',draw));
        container.append(el('div',{className:'photo-compare'},[el('strong',{textContent:'Comparar'}),el('div',{className:'photo-compare-tools'},[selA,el('span',{textContent:'→'}),selB,selP]),view])); draw();
      }
      // galería
      const gal=el('div',{className:'photo-gallery'});
      dates.forEach(d=>{ const row=el('div',{className:'photo-day'},[el('div',{className:'photo-day-title',textContent:dateES(d)})]); const grid=el('div',{className:'photo-grid'});
        items.filter(i=>i.date===d).forEach(r=>{ const sh=el('button',{type:'button',className:'photo-btn',textContent:'Compartir'}); sh.addEventListener('click',async()=>{ const res=await share(r,opts.shareTitle||'Foto de progreso'); if(res==='downloaded') toast('Foto descargada: envíala desde tu galería.'); });
          const del=el('button',{type:'button',className:'photo-btn danger',textContent:'Borrar'}); del.addEventListener('click',async()=>{ if(!confirm('¿Borrar esta foto de este dispositivo?')) return; await remove(r.id); render(); });
          grid.append(el('figure',{className:'photo-item'},[el('img',{src:urlOf(r.blob),alt:`${POSES[r.pose]||r.pose} ${dateES(d)}`,loading:'lazy'}),el('figcaption',{textContent:POSES[r.pose]||r.pose}),el('div',{className:'photo-actions'},[sh,del])])); });
        row.append(grid); gal.append(row); });
      container.append(gal);
    }
    render(); return {render};
  }
  global.JRPhotos={mount,list,add,remove,resize,POSES};
})(window);
