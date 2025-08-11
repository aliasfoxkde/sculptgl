/**
 * SculptGL Service Worker - Enhanced Offline Support
 * Provides comprehensive caching for 3D sculpting functionality
 */

// Cache configuration
const CACHE_VERSION = '2.0.0';
const CACHE_NAME = `sculptgl-static-v${CACHE_VERSION}`;
const RUNTIME_CACHE = `sculptgl-runtime-v${CACHE_VERSION}`;
const ASSETS_CACHE = `sculptgl-assets-v${CACHE_VERSION}`;

// Static assets to cache immediately
const STATIC_CACHE_URLS = [
  '/',
  '/index.html',
  '/sculptgl.js',
  '/css/yagui.css',
  '/manifest.json',
  '/404.html',
  // Core icons
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png',
  // Essential matcaps for 3D rendering
  '/resources/matcaps/clay.jpg',
  '/resources/matcaps/white.jpg',
  '/resources/matcaps/pearl.jpg',
  '/resources/matcaps/skin.jpg',
  // Essential environment maps
  '/resources/environments/studio_small_01_1k.png',
  '/resources/environments/mpumalanga_veld_1k.png',
  // Alpha textures for sculpting tools
  '/resources/alpha/skin.jpg',
  '/resources/alpha/square.jpg',
  // UI assets
  '/resources/dropper.png',
  '/resources/uv.png'
];

// Assets to cache on demand (lazy loading)
const LAZY_CACHE_PATTERNS = [
  /^\/resources\/matcaps\/.+\.(jpg|png)$/,
  /^\/resources\/environments\/.+\.(jpg|png)$/,
  /^\/resources\/alpha\/.+\.(jpg|png)$/,
  /^\/lib\/.+\.(js|css)$/,
  /^\/worker\/.+\.js$/
];

// Network-first patterns (require fresh data)
const NETWORK_FIRST_PATTERNS = [
  /^\/api\//,
  /^https:\/\/api\.sketchfab\.com/,
  /^https:\/\/www\.sculpteo\.com/,
  /^https:\/\/i\.materialise\.com/
];

// Cache-first patterns (static assets)
const CACHE_FIRST_PATTERNS = [
  /^\/css\/.+\.(css)$/,
  /^\/resources\/.+\.(jpg|png|gif|svg)$/,
  /^\/icons\/.+\.(png|svg|ico)$/,
  /^\/lib\/.+\.(js|css)$/,
  /^\/worker\/.+\.js$/
];

// Offline detection and user feedback
let isOnline = true;
let offlineNotificationShown = false;

// Install event - cache static assets
self.addEventListener('install', event => {
  console.log('SculptGL Service Worker installing...');

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Caching static assets for offline 3D sculpting...');
        return cache.addAll(STATIC_CACHE_URLS);
      })
      .then(() => {
        console.log('Static assets cached successfully');
        return self.skipWaiting();
      })
      .catch(error => {
        console.error('Failed to cache static assets:', error);
        throw error;
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  console.log('SculptGL Service Worker activating...');

  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            if (cacheName !== CACHE_NAME &&
                cacheName !== RUNTIME_CACHE &&
                cacheName !== ASSETS_CACHE) {
              console.log('Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Cache cleanup completed');
        return self.clients.claim();
      })
  );
});

// Fetch event - handle all network requests with appropriate caching strategy
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip API requests that should always go to network
  if (shouldSkipCache(url)) {
    return;
  }

  event.respondWith(handleFetchRequest(request, url));
});

// Determine caching strategy based on URL patterns
function shouldSkipCache(url) {
  // Skip external API calls that require authentication or real-time data
  return NETWORK_FIRST_PATTERNS.some(pattern => pattern.test(url.href)) &&
         !url.origin.includes(self.location.origin);
}

// Main fetch handler with intelligent caching strategies
async function handleFetchRequest(request, url) {
  try {
    // Strategy 1: Cache-first for static assets
    if (CACHE_FIRST_PATTERNS.some(pattern => pattern.test(url.pathname))) {
      return await cacheFirstStrategy(request);
    }

    // Strategy 2: Network-first for API calls
    if (NETWORK_FIRST_PATTERNS.some(pattern => pattern.test(url.href))) {
      return await networkFirstStrategy(request);
    }

    // Strategy 3: Stale-while-revalidate for lazy-loaded assets
    if (LAZY_CACHE_PATTERNS.some(pattern => pattern.test(url.pathname))) {
      return await staleWhileRevalidateStrategy(request);
    }

    // Strategy 4: Network-first with cache fallback for everything else
    return await networkFirstWithFallback(request);

  } catch (error) {
    console.error('Fetch handler error:', error);
    return await getOfflineFallback(request);
  }
}

// Cache-first strategy for static assets
async function cacheFirstStrategy(request) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(ASSETS_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    return await getOfflineFallback(request);
  }
}
// Network-first strategy for API calls
async function networkFirstStrategy(request) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    throw error;
  }
}

// Stale-while-revalidate strategy for lazy-loaded assets
async function staleWhileRevalidateStrategy(request) {
  const cachedResponse = await caches.match(request);

  const fetchPromise = fetch(request).then(networkResponse => {
    if (networkResponse.ok) {
      const cache = caches.open(ASSETS_CACHE);
      cache.then(c => c.put(request, networkResponse.clone()));
    }
    return networkResponse;
  }).catch(error => {
    console.warn('Failed to fetch asset:', request.url, error);
    return null;
  });

  return cachedResponse || await fetchPromise;
}

// Network-first with cache fallback for general requests
async function networkFirstWithFallback(request) {
  try {
    const networkResponse = await fetch(request);

    if (networkResponse.ok) {
      // Cache successful responses
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch (error) {
    // Network failed, try cache
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    // No cache available, return offline fallback
    return await getOfflineFallback(request);
  }
}

// Offline fallback responses
async function getOfflineFallback(request) {
  const url = new URL(request.url);

  // For HTML documents, return the main app
  if (request.destination === 'document' ||
      request.headers.get('accept')?.includes('text/html')) {
    const cachedApp = await caches.match('/index.html');
    if (cachedApp) {
      return cachedApp;
    }
  }

  // For images, return a placeholder or cached version
  if (request.destination === 'image') {
    // Try to find any cached version of the image
    const cachedImage = await caches.match(request);
    if (cachedImage) {
      return cachedImage;
    }

    // Return a simple offline indicator
    return new Response(
      '<svg width="200" height="200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#f0f0f0"/><text x="100" y="100" text-anchor="middle" fill="#666">Offline</text></svg>',
      {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'no-cache'
        }
      }
    );
  }

  // For other resources, return a generic offline response
  return new Response(
    JSON.stringify({
      error: 'Offline',
      message: 'This resource is not available offline',
      offline: true
    }),
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      }
    }
  );
}

// Background sync for saving sculptures when back online
self.addEventListener('sync', event => {
  if (event.tag === 'save-sculpture') {
    event.waitUntil(handleBackgroundSave());
  }
});

async function handleBackgroundSave() {
  try {
    const pendingSaves = await getPendingSaves();

    for (const save of pendingSaves) {
      try {
        await saveSculpture(save);
        await removePendingSave(save.id);
        console.log('Successfully synced sculpture save:', save.id);
      } catch (error) {
        console.error('Failed to sync sculpture save:', save.id, error);
      }
    }
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

// IndexedDB operations for offline sculpture storage
async function getPendingSaves() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('SculptGL-Offline', 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['pendingSaves'], 'readonly');
      const store = transaction.objectStore('pendingSaves');
      const getAllRequest = store.getAll();

      getAllRequest.onsuccess = () => resolve(getAllRequest.result);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('pendingSaves')) {
        const store = db.createObjectStore('pendingSaves', { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

async function saveSculpture(sculptureData) {
  // This would integrate with the actual save mechanism
  // For now, we'll simulate the save operation
  console.log('Saving sculpture to server:', sculptureData.id);

  // In a real implementation, this would make an API call
  // to save the sculpture data to the server
  return Promise.resolve();
}

async function removePendingSave(saveId) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('SculptGL-Offline', 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['pendingSaves'], 'readwrite');
      const store = transaction.objectStore('pendingSaves');
      const deleteRequest = store.delete(saveId);

      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
    };
  });
}
// Push notification handling
self.addEventListener('push', event => {
  if (event.data) {
    const notificationData = event.data.json();

    event.waitUntil(
      self.registration.showNotification(notificationData.title || 'SculptGL', {
        body: notificationData.body || 'New update available',
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-72x72.png',
        tag: 'sculptgl-notification',
        data: notificationData.data || {},
        actions: [
          {
            action: 'open',
            title: 'Open SculptGL'
          },
          {
            action: 'dismiss',
            title: 'Dismiss'
          }
        ]
      })
    );
  }
});

// Notification click handling
self.addEventListener('notificationclick', event => {
  event.notification.close();

  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then(clientList => {
        // If SculptGL is already open, focus it
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            return client.focus();
          }
        }

        // Otherwise, open a new window
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
    );
  }
});

// Message handling for communication with main app
self.addEventListener('message', event => {
  const { type, data } = event.data;

  switch (type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;

    case 'GET_CACHE_STATUS':
      getCacheStatus().then(status => {
        event.ports[0].postMessage({ type: 'CACHE_STATUS', data: status });
      });
      break;

    case 'CLEAR_CACHE':
      clearAllCaches().then(() => {
        event.ports[0].postMessage({ type: 'CACHE_CLEARED' });
      });
      break;

    case 'PRELOAD_ASSETS':
      preloadAssets(data.urls).then(results => {
        event.ports[0].postMessage({ type: 'PRELOAD_COMPLETE', data: results });
      });
      break;

    case 'SAVE_OFFLINE':
      saveForOffline(data).then(result => {
        event.ports[0].postMessage({ type: 'SAVE_OFFLINE_COMPLETE', data: result });
      });
      break;
  }
});

// Cache management utilities
async function getCacheStatus() {
  const cacheNames = await caches.keys();
  const status = {};

  for (const cacheName of cacheNames) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    status[cacheName] = {
      size: keys.length,
      urls: keys.map(request => request.url)
    };
  }

  return status;
}

async function clearAllCaches() {
  const cacheNames = await caches.keys();
  return Promise.all(
    cacheNames.map(cacheName => caches.delete(cacheName))
  );
}

async function preloadAssets(urls) {
  const results = [];
  const cache = await caches.open(ASSETS_CACHE);

  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await cache.put(url, response.clone());
        results.push({ url, success: true });
      } else {
        results.push({ url, success: false, error: `HTTP ${response.status}` });
      }
    } catch (error) {
      results.push({ url, success: false, error: error.message });
    }
  }

  return results;
}

async function saveForOffline(sculptureData) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('SculptGL-Offline', 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['pendingSaves'], 'readwrite');
      const store = transaction.objectStore('pendingSaves');

      const saveData = {
        id: sculptureData.id || Date.now().toString(),
        data: sculptureData,
        timestamp: Date.now()
      };

      const addRequest = store.put(saveData);
      addRequest.onsuccess = () => resolve(saveData);
      addRequest.onerror = () => reject(addRequest.error);
    };
  });
}

// Periodic cache cleanup
self.addEventListener('periodicsync', event => {
  if (event.tag === 'cache-cleanup') {
    event.waitUntil(performCacheCleanup());
  }
});

async function performCacheCleanup() {
  const cache = await caches.open(RUNTIME_CACHE);
  const requests = await cache.keys();
  const now = Date.now();
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

  for (const request of requests) {
    const response = await cache.match(request);
    const dateHeader = response.headers.get('date');

    if (dateHeader) {
      const responseDate = new Date(dateHeader).getTime();
      if (now - responseDate > maxAge) {
        await cache.delete(request);
        console.log('Cleaned up old cache entry:', request.url);
      }
    }
  }
}

// Network status monitoring
self.addEventListener('online', () => {
  isOnline = true;
  offlineNotificationShown = false;
  console.log('SculptGL: Back online');

  // Notify all clients about online status
  self.clients.matchAll().then(clients => {
    clients.forEach(client => {
      client.postMessage({ type: 'ONLINE_STATUS', online: true });
    });
  });
});

self.addEventListener('offline', () => {
  isOnline = false;
  console.log('SculptGL: Gone offline');

  // Notify all clients about offline status
  self.clients.matchAll().then(clients => {
    clients.forEach(client => {
      client.postMessage({ type: 'ONLINE_STATUS', online: false });
    });
  });
});

console.log('SculptGL Service Worker loaded - Enhanced offline support enabled');