'use strict';
/* JR Training Performance · Service worker de la app (solo cuando se abre desde internet, p. ej. Netlify).
   Estrategia «red primero»: con conexión siempre carga la versión más reciente y la guarda;
   sin conexión (gimnasio sin cobertura) usa la última copia guardada. No guarda datos de clientes:
   esos están en el almacenamiento del navegador, no en la caché. Cambia CACHE en cada versión. */
const CACHE = 'jr-nutricion-1.23.0';
const FILES = ['./', './index.html', './styles.css', './app.js', './base-jr.js', './foods-bedca.js', './fotos.js', './recetas.js', './guias.js', './codec.js', './progreso.js', './logo.js', './cloud.js',
  './cliente.html', './cliente.css', './cliente.js', './manifest.webmanifest', './iconos/icono-192.png', './iconos/icono-512.png', './iconos/icono-adaptable-512.png', './iconos/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // recursos externos (fuentes): los gestiona el navegador
  // Red primero, pero si tarda más de 4 s (mala cobertura) se usa la copia guardada y la red la actualiza por detrás.
  const fromCache = () => caches.match(req, {ignoreSearch: true}).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
  // cache:'no-cache' obliga a preguntar al servidor si hay versión nueva (evita mezclar archivos viejos y nuevos).
  const net = fetch(req.mode === 'navigate' ? req.url : req, {cache: 'no-cache'}).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.respondWith(new Promise(resolve => {
    let done = false; const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => fromCache().then(finish), 4000);
    net.then(r => { clearTimeout(timer); finish(r); })
       .catch(() => { clearTimeout(timer); fromCache().then(r => { if (r) finish(r); else if (!done) { done = true; resolve(Response.error()); } }); });
  }));
});
