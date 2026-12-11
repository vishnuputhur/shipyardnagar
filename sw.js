const CACHE_NAME = 'shipyard-nagar-v13'; // അടുത്ത അപ്ഡേറ്റിൽ ഇത് v14 ആക്കുക

const STATIC_ASSETS = [
  './',
  './index.html',
  './assets/head.png',
  './assets/logo.jpg',
  'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// 1. ഇൻസ്റ്റാൾ ചെയ്യുമ്പോൾ കാത്തുനിൽക്കാതെ ഉടൻ ആക്റ്റീവ് ആകാൻ
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.log('Pre-cache skipped some files:', err);
      });
    })
  );
});

// 2. ആക്റ്റീവ് ആകുമ്പോൾ പഴയ വേർഷൻ (v12 അടക്കം) എല്ലാം ഡിലീറ്റ് ചെയ്ത് കൺട്രോൾ ഏറ്റെടുക്കാൻ
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Old cache removed:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. Network-First: HTML എപ്പോഴും നെറ്റിൽ നിന്ന് ഫ്രഷ് ആയി എടുക്കും; Firebase ഒരിക്കലും ക്യാഷ് ചെയ്യില്ല
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = req.url;

  // Firebase / Google APIs / POST requests ഒരിക്കലും ക്യാഷ് ചെയ്യരുത്
  if (
    req.method !== 'GET' ||
    url.includes('firestore.googleapis.com') ||
    url.includes('firebase') ||
    url.includes('identitytoolkit') ||
    url.includes('securetoken') ||
    url.includes('googleapis.com/google.firestore') ||
    url.includes('gstatic.com/firebasejs')
  ) {
    return;
  }

  // HTML പേജുകൾ എപ്പോഴും നെറ്റിൽ നിന്ന് (no-store) എടുക്കും, നെറ്റ് ഇല്ലെങ്കിൽ മാത്രം ക്യാഷ്
  if (req.mode === 'navigate' || url.endsWith('.html')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, responseClone));
          }
          return networkResponse;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // CSS, Fonts, Images എന്നിവയ്ക്ക് Cache-First (വേഗത്തിൽ ലോഡ് ആകാൻ)
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(req).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, responseClone));
        }
        return networkResponse;
      });
    })
  );
});
