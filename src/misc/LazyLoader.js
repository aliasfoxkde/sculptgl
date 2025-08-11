/**
 * Lazy loading utility for large assets
 * Helps reduce initial bundle size by loading assets on demand
 */

var LazyLoader = {};

// Cache for loaded assets
LazyLoader._cache = new Map();
LazyLoader._loading = new Map();

// Load an asset with caching
LazyLoader.loadAsset = function(url, type = 'blob') {
  // Return cached asset if available
  if (LazyLoader._cache.has(url)) {
    return Promise.resolve(LazyLoader._cache.get(url));
  }

  // Return existing promise if already loading
  if (LazyLoader._loading.has(url)) {
    return LazyLoader._loading.get(url);
  }

  // Create new loading promise
  const loadPromise = LazyLoader._loadAssetInternal(url, type)
    .then(asset => {
      LazyLoader._cache.set(url, asset);
      LazyLoader._loading.delete(url);
      return asset;
    })
    .catch(error => {
      LazyLoader._loading.delete(url);
      throw error;
    });

  LazyLoader._loading.set(url, loadPromise);
  return loadPromise;
};

// Internal asset loading
LazyLoader._loadAssetInternal = function(url, type) {
  return new Promise((resolve, reject) => {
    if (type === 'image') {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
      img.src = url;
    } else {
      // Use fetch for other types
      fetch(url)
        .then(response => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }
          
          switch (type) {
            case 'blob':
              return response.blob();
            case 'arraybuffer':
              return response.arrayBuffer();
            case 'text':
              return response.text();
            case 'json':
              return response.json();
            default:
              return response.blob();
          }
        })
        .then(resolve)
        .catch(reject);
    }
  });
};

// Preload critical assets
LazyLoader.preloadCritical = function(urls) {
  const promises = urls.map(url => {
    const type = url.endsWith('.png') || url.endsWith('.jpg') ? 'image' : 'blob';
    return LazyLoader.loadAsset(url, type).catch(error => {
      console.warn(`Failed to preload ${url}:`, error);
      return null;
    });
  });
  
  return Promise.allSettled(promises);
};

// Clear cache to free memory
LazyLoader.clearCache = function() {
  LazyLoader._cache.clear();
  LazyLoader._loading.clear();
};

// Get cache statistics
LazyLoader.getCacheStats = function() {
  return {
    cached: LazyLoader._cache.size,
    loading: LazyLoader._loading.size,
    urls: Array.from(LazyLoader._cache.keys())
  };
};

// Environment texture lazy loading
LazyLoader.loadEnvironmentTexture = function(path) {
  // For local development, load directly
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return LazyLoader.loadAsset(path, 'image');
  }
  
  // For production, use lazy loading with lower priority
  return new Promise((resolve, reject) => {
    // Use requestIdleCallback if available for non-critical loading
    const loadFn = () => LazyLoader.loadAsset(path, 'image').then(resolve).catch(reject);
    
    if (window.requestIdleCallback) {
      window.requestIdleCallback(loadFn, { timeout: 5000 });
    } else {
      // Fallback for browsers without requestIdleCallback
      setTimeout(loadFn, 100);
    }
  });
};

export default LazyLoader;
