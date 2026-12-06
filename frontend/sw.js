const SHELL_CACHE = 'bitarec-shell-v1.4.0';
const API_CACHE = 'bitarec-api-v1.4.0';

const SHELL_ASSETS = [
    './',
    './index.html',
    './css/tailwind.css',
    './js/app.js',
    './manifest.json',
    './icons/icon.svg',
    './icons/icon-192.png',
];

const CACHEABLE_API_PREFIXES = ['/api/puntos', '/api/cebos', '/api/especies', '/api/tiradas', '/api/estadistiques'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== SHELL_CACHE && key !== API_CACHE)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    );
});

async function networkFirst(request, cacheName, fallbackShellUrl = null) {
    try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }
        return networkResponse;
    } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (fallbackShellUrl) {
            const shellFallback = await caches.match(fallbackShellUrl);
            if (shellFallback) return shellFallback;
        }
        return new Response(
            JSON.stringify({ error: 'Sense connexió a la xarxa (mode offline).' }),
            {
                status: 503,
                headers: { 'Content-Type': 'application/json; charset=utf-8' },
            }
        );
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // Endpoints de lectura de l'API (punts, esquers, espècies, tirades)
    if (url.pathname.startsWith('/api/')) {
        const isCacheableApi = CACHEABLE_API_PREFIXES.some((prefix) =>
            url.pathname === prefix || url.pathname.startsWith(`${prefix}?`)
        );
        if (!isCacheableApi) return;
        event.respondWith(networkFirst(request, API_CACHE));
        return;
    }

    // Navegació i recursos estàtics de l'app shell
    const fallback = request.mode === 'navigate' ? './index.html' : null;
    event.respondWith(networkFirst(request, SHELL_CACHE, fallback));
});
