'use strict';
/* JR Training Performance · Códec de enlaces sin servidor
   Convierte un objeto en texto apto para URL (comprimido con deflate cuando el navegador lo permite)
   y viceversa. Lo usan la app del entrenador (index.html) y la página del cliente (cliente.html).
   Los datos viajan en el fragmento (#...) del enlace: los navegadores no lo envían al servidor que aloja la página. */
(function(global){
  const MAX_INPUT = 200000; // límite de seguridad para textos pegados o enlaces manipulados

  function bytesToB64url(bytes){
    let bin=''; for(let i=0;i<bytes.length;i+=0x8000) bin+=String.fromCharCode.apply(null, bytes.subarray(i,i+0x8000));
    return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function b64urlToBytes(text){
    const b64=text.replace(/-/g,'+').replace(/_/g,'/'); const pad=b64.length%4?'='.repeat(4-b64.length%4):'';
    const bin=atob(b64+pad); const out=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i);
    return out;
  }
  async function streamBytes(bytes, stream){
    const res=new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await res.arrayBuffer());
  }
  const canCompress = () => typeof CompressionStream==='function' && typeof DecompressionStream==='function';

  /* Devuelve 'z<base64url>' (comprimido) o 'j<base64url>' (sin comprimir). */
  async function encode(obj){
    const bytes=new TextEncoder().encode(JSON.stringify(obj));
    if(canCompress()){
      try { return 'z'+bytesToB64url(await streamBytes(bytes,new CompressionStream('deflate-raw'))); }
      catch(e){ /* se usa la versión sin comprimir */ }
    }
    return 'j'+bytesToB64url(bytes);
  }
  async function decode(text){
    text=String(text||'').trim();
    if(!text || text.length>MAX_INPUT || !/^[zj][A-Za-z0-9_-]+$/.test(text)) throw new Error('Código no válido o incompleto.');
    let bytes=b64urlToBytes(text.slice(1));
    if(text[0]==='z'){
      if(!canCompress()) throw new Error('Este navegador no puede abrir el enlace. Actualízalo o usa Chrome, Safari o Firefox recientes.');
      bytes=await streamBytes(bytes,new DecompressionStream('deflate-raw'));
    }
    if(bytes.length>MAX_INPUT*4) throw new Error('El contenido es demasiado grande.');
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  global.JRCodec = { encode, decode, LOG_PREFIX:'JRREG.', PLAN_PARAM:'d' };
})(window);
