// =============================================================
// SW.JS — Service Worker
// =============================================================
// O Service Worker permite que o app funcione OFFLINE.
// Ele intercepta requests de rede e serve arquivos do cache.
//
// COMO FUNCIONA:
// 1. Na instalação, cacheia todos os arquivos estáticos
// 2. Quando o app faz um request:
//    - Se for para Supabase/CDN → passa direto (não cacheia)
//    - Se for arquivo local → retorna do cache (se tiver)
// 3. Se o cache não tiver, busca da rede
//
// IMPORTANTE:
// - NUNCA cacheia dados do Supabase (sempre busca fresco)
// - Cacheia apenas arquivos estáticos (HTML, CSS, JS)
// - O nome do cache muda a cada versão (força atualização)
// =============================================================

const CACHE_NAME = 'treinamentos-v4';  // Versão do cache (mudar a cada update)

// Lista de arquivos para cachear na instalação
const URLS_TO_CACHE = [
  './',
  './index.html',
  './styles.css',
  './config.js',
  './app.js',
  './auth.js',
  './storage.js',
  './state.js',
  './seed-data.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './logo.png'
];

// -------------------------------------------------------
// INSTALL — Cacheia os arquivos estáticos
// -------------------------------------------------------
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(URLS_TO_CACHE))
  );
});

// -------------------------------------------------------
// FETCH — Intercepta requests de rede
// -------------------------------------------------------
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // NUNCA cacheia: Supabase, CDNs externos, APIs
  // Esses sempre vão direto pra rede (dados precisam ser frescos)
  if (url.includes('supabase.co') || url.includes('unpkg.com') || url.includes('cdn.jsdelivr')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Para arquivos locais: cache-first (rápido, funciona offline)
  // Se não tiver no cache, busca da rede
  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  );
});
