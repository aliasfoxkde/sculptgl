/**
 * Offline Manager for SculptGL
 * Handles offline detection, user feedback, and offline functionality coordination
 */

class OfflineManager {
  constructor(main) {
    this._main = main;
    this._isOnline = navigator.onLine;
    this._offlineNotification = null;
    this._serviceWorker = null;
    this._offlineStorage = null;
    this._pendingSaves = new Map();
    
    this.init();
  }

  init() {
    // Register service worker communication
    this.setupServiceWorkerCommunication();
    
    // Setup online/offline event listeners
    window.addEventListener('online', this.onOnline.bind(this));
    window.addEventListener('offline', this.onOffline.bind(this));
    
    // Setup offline storage
    this.initOfflineStorage();
    
    // Setup UI feedback
    this.createOfflineIndicator();
    
    // Initial status check
    this.updateOnlineStatus(navigator.onLine);
  }

  async setupServiceWorkerCommunication() {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        this._serviceWorker = registration.active;
        
        // Listen for messages from service worker
        navigator.serviceWorker.addEventListener('message', this.handleServiceWorkerMessage.bind(this));
        
        console.log('OfflineManager: Service worker communication established');
      } catch (error) {
        console.error('OfflineManager: Failed to setup service worker communication:', error);
      }
    }
  }

  handleServiceWorkerMessage(event) {
    const { type, data } = event.data;
    
    switch (type) {
      case 'ONLINE_STATUS':
        this.updateOnlineStatus(data.online);
        break;
        
      case 'CACHE_STATUS':
        this.handleCacheStatus(data);
        break;
        
      case 'SAVE_OFFLINE_COMPLETE':
        this.handleOfflineSaveComplete(data);
        break;
        
      case 'PRELOAD_COMPLETE':
        this.handlePreloadComplete(data);
        break;
    }
  }

  async initOfflineStorage() {
    try {
      // Initialize IndexedDB for offline sculpture storage
      const request = indexedDB.open('SculptGL-Offline', 1);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        // Create object stores
        if (!db.objectStoreNames.contains('sculptures')) {
          const sculptureStore = db.createObjectStore('sculptures', { keyPath: 'id' });
          sculptureStore.createIndex('name', 'name', { unique: false });
          sculptureStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
        
        if (!db.objectStoreNames.contains('settings')) {
          const settingsStore = db.createObjectStore('settings', { keyPath: 'key' });
        }
        
        if (!db.objectStoreNames.contains('assets')) {
          const assetsStore = db.createObjectStore('assets', { keyPath: 'url' });
          assetsStore.createIndex('type', 'type', { unique: false });
        }
      };
      
      request.onsuccess = (event) => {
        this._offlineStorage = event.target.result;
        console.log('OfflineManager: Offline storage initialized');
      };
      
      request.onerror = (event) => {
        console.error('OfflineManager: Failed to initialize offline storage:', event.target.error);
      };
    } catch (error) {
      console.error('OfflineManager: IndexedDB not supported:', error);
    }
  }

  createOfflineIndicator() {
    // Create offline status indicator
    const indicator = document.createElement('div');
    indicator.id = 'offline-indicator';
    indicator.style.cssText = `
      position: fixed;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      background: #ff6b6b;
      color: white;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 500;
      z-index: 10000;
      display: none;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      transition: all 0.3s ease;
    `;
    indicator.innerHTML = '📡 Offline Mode - Limited functionality available';
    
    document.body.appendChild(indicator);
    this._offlineNotification = indicator;
  }

  onOnline() {
    console.log('OfflineManager: Back online');
    this.updateOnlineStatus(true);
    this.syncPendingData();
  }

  onOffline() {
    console.log('OfflineManager: Gone offline');
    this.updateOnlineStatus(false);
    this.showOfflineCapabilities();
  }

  updateOnlineStatus(isOnline) {
    this._isOnline = isOnline;
    
    if (this._offlineNotification) {
      if (isOnline) {
        this._offlineNotification.style.display = 'none';
      } else {
        this._offlineNotification.style.display = 'block';
      }
    }
    
    // Update UI elements based on online status
    this.updateUIForOfflineMode(!isOnline);
    
    // Notify main application
    if (this._main && this._main.getGui) {
      const gui = this._main.getGui();
      if (gui && gui.updateOfflineStatus) {
        gui.updateOfflineStatus(isOnline);
      }
    }
  }

  updateUIForOfflineMode(isOffline) {
    // Disable/enable network-dependent features
    const networkFeatures = [
      'exportSketchfab',
      'exportSculpteo', 
      'exportMaterialise'
    ];
    
    networkFeatures.forEach(feature => {
      const element = document.querySelector(`[data-feature="${feature}"]`);
      if (element) {
        element.disabled = isOffline;
        element.title = isOffline ? 'Not available offline' : '';
        element.style.opacity = isOffline ? '0.5' : '1';
      }
    });
    
    // Show offline-specific UI hints
    if (isOffline) {
      this.showOfflineHints();
    } else {
      this.hideOfflineHints();
    }
  }

  showOfflineCapabilities() {
    // Show a modal or notification about what works offline
    const modal = document.createElement('div');
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.7);
      z-index: 20000;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    
    modal.innerHTML = `
      <div style="background: white; padding: 30px; border-radius: 10px; max-width: 500px; margin: 20px;">
        <h3 style="margin-top: 0; color: #333;">🎨 Offline Mode Active</h3>
        <p><strong>Available offline:</strong></p>
        <ul style="margin: 15px 0;">
          <li>✅ 3D sculpting and modeling</li>
          <li>✅ All sculpting tools and brushes</li>
          <li>✅ Local file save/load (.sgl, .obj, .stl, .ply)</li>
          <li>✅ Texture painting and materials</li>
          <li>✅ Camera controls and rendering</li>
          <li>✅ Undo/redo functionality</li>
        </ul>
        <p><strong>Requires internet:</strong></p>
        <ul style="margin: 15px 0;">
          <li>❌ Sketchfab, Sculpteo, Materialise uploads</li>
          <li>❌ External model loading from URLs</li>
          <li>❌ Cloud storage sync</li>
        </ul>
        <button onclick="this.parentElement.parentElement.remove()" 
                style="background: #4a90e2; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">
          Continue Sculpting
        </button>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
      if (modal.parentElement) {
        modal.remove();
      }
    }, 10000);
  }

  showOfflineHints() {
    // Add visual indicators for offline-available features
    const offlineFeatures = document.querySelectorAll('[data-offline="true"]');
    offlineFeatures.forEach(element => {
      element.style.border = '2px solid #4CAF50';
      element.title = 'Available offline';
    });
  }

  hideOfflineHints() {
    const offlineFeatures = document.querySelectorAll('[data-offline="true"]');
    offlineFeatures.forEach(element => {
      element.style.border = '';
      element.title = '';
    });
  }

  // Save sculpture data for offline access
  async saveSculptureOffline(sculptureData) {
    if (!this._offlineStorage) {
      throw new Error('Offline storage not available');
    }
    
    return new Promise((resolve, reject) => {
      const transaction = this._offlineStorage.transaction(['sculptures'], 'readwrite');
      const store = transaction.objectStore('sculptures');
      
      const saveData = {
        id: sculptureData.id || Date.now().toString(),
        name: sculptureData.name || 'Untitled Sculpture',
        data: sculptureData,
        timestamp: Date.now(),
        offline: true
      };
      
      const request = store.put(saveData);
      request.onsuccess = () => resolve(saveData);
      request.onerror = () => reject(request.error);
    });
  }

  // Load offline sculptures
  async getOfflineSculptures() {
    if (!this._offlineStorage) {
      return [];
    }
    
    return new Promise((resolve, reject) => {
      const transaction = this._offlineStorage.transaction(['sculptures'], 'readonly');
      const store = transaction.objectStore('sculptures');
      const request = store.getAll();
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Sync pending data when back online
  async syncPendingData() {
    if (!this._isOnline || !this._serviceWorker) {
      return;
    }
    
    try {
      // Trigger background sync for pending saves
      if ('serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype) {
        const registration = await navigator.serviceWorker.ready;
        await registration.sync.register('save-sculpture');
        console.log('OfflineManager: Background sync registered');
      }
    } catch (error) {
      console.error('OfflineManager: Failed to register background sync:', error);
    }
  }

  // Preload essential assets for offline use
  async preloadOfflineAssets() {
    if (!this._serviceWorker) {
      return;
    }
    
    const essentialAssets = [
      '/resources/matcaps/clay.jpg',
      '/resources/matcaps/white.jpg',
      '/resources/matcaps/pearl.jpg',
      '/resources/environments/studio_small_01_1k.png',
      '/resources/alpha/skin.jpg',
      '/resources/alpha/square.jpg'
    ];
    
    try {
      const channel = new MessageChannel();
      this._serviceWorker.postMessage(
        { type: 'PRELOAD_ASSETS', data: { urls: essentialAssets } },
        [channel.port2]
      );
      
      return new Promise((resolve) => {
        channel.port1.onmessage = (event) => {
          if (event.data.type === 'PRELOAD_COMPLETE') {
            resolve(event.data.data);
          }
        };
      });
    } catch (error) {
      console.error('OfflineManager: Failed to preload assets:', error);
    }
  }

  handleCacheStatus(status) {
    console.log('OfflineManager: Cache status:', status);
  }

  handleOfflineSaveComplete(data) {
    console.log('OfflineManager: Offline save completed:', data);
  }

  handlePreloadComplete(results) {
    console.log('OfflineManager: Asset preload completed:', results);
  }

  // Check if a feature is available offline
  isFeatureAvailableOffline(feature) {
    const offlineFeatures = [
      'sculpting',
      'painting',
      'file-save',
      'file-load-local',
      'undo-redo',
      'camera-controls',
      'rendering',
      'materials-local'
    ];
    
    return offlineFeatures.includes(feature);
  }

  // Get offline status
  isOnline() {
    return this._isOnline;
  }

  // Cleanup
  destroy() {
    window.removeEventListener('online', this.onOnline.bind(this));
    window.removeEventListener('offline', this.onOffline.bind(this));
    
    if (this._offlineStorage) {
      this._offlineStorage.close();
    }
    
    if (this._offlineNotification) {
      this._offlineNotification.remove();
    }
  }
}

export default OfflineManager;
