/**
 * Offline Functionality Test Script for SculptGL PWA
 * Tests offline capabilities across various scenarios
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 Testing SculptGL Offline Functionality...\n');

let errors = [];
let warnings = [];
let passed = [];

// Test 1: Service Worker Validation
console.log('🔧 Testing Service Worker...');

try {
  const swPath = 'app/sw.js';
  if (fs.existsSync(swPath)) {
    const swContent = fs.readFileSync(swPath, 'utf8');
    
    // Check for enhanced offline features
    const requiredFeatures = [
      'CACHE_NAME',
      'RUNTIME_CACHE', 
      'ASSETS_CACHE',
      'STATIC_CACHE_URLS',
      'cacheFirstStrategy',
      'networkFirstStrategy',
      'staleWhileRevalidateStrategy',
      'getOfflineFallback',
      'IndexedDB',
      'background sync',
      'offline detection'
    ];
    
    requiredFeatures.forEach(feature => {
      const patterns = {
        'CACHE_NAME': /CACHE_NAME\s*=/,
        'RUNTIME_CACHE': /RUNTIME_CACHE\s*=/,
        'ASSETS_CACHE': /ASSETS_CACHE\s*=/,
        'STATIC_CACHE_URLS': /STATIC_CACHE_URLS\s*=/,
        'cacheFirstStrategy': /cacheFirstStrategy/,
        'networkFirstStrategy': /networkFirstStrategy/,
        'staleWhileRevalidateStrategy': /staleWhileRevalidateStrategy/,
        'getOfflineFallback': /getOfflineFallback/,
        'IndexedDB': /indexedDB/i,
        'background sync': /sync.*event/i,
        'offline detection': /online.*offline/i
      };
      
      if (patterns[feature] && patterns[feature].test(swContent)) {
        passed.push(`Service Worker: ${feature} implemented`);
        console.log(`  ✅ ${feature} found`);
      } else {
        warnings.push(`Service Worker missing advanced ${feature} functionality`);
        console.log(`  ⚠️  ${feature} not found or incomplete`);
      }
    });
    
    // Check cache strategy coverage
    const cacheStrategies = [
      'cache-first',
      'network-first', 
      'stale-while-revalidate'
    ];
    
    cacheStrategies.forEach(strategy => {
      const strategyPattern = new RegExp(strategy.replace('-', '.*'), 'i');
      if (strategyPattern.test(swContent)) {
        passed.push(`Cache strategy: ${strategy} implemented`);
        console.log(`  ✅ ${strategy} strategy found`);
      } else {
        warnings.push(`Missing ${strategy} cache strategy`);
        console.log(`  ⚠️  ${strategy} strategy not found`);
      }
    });
    
  } else {
    errors.push('Service worker file not found');
    console.log('  ❌ sw.js not found');
  }
} catch (error) {
  errors.push(`Error reading service worker: ${error.message}`);
}

// Test 2: Offline Manager Validation
console.log('\n📱 Testing Offline Manager...');

try {
  const offlineManagerPath = 'src/misc/OfflineManager.js';
  if (fs.existsSync(offlineManagerPath)) {
    const content = fs.readFileSync(offlineManagerPath, 'utf8');
    
    const offlineFeatures = [
      'offline detection',
      'user feedback',
      'IndexedDB storage',
      'service worker communication',
      'offline capabilities display',
      'pending saves management'
    ];
    
    offlineFeatures.forEach(feature => {
      const patterns = {
        'offline detection': /navigator\.onLine|online.*offline/i,
        'user feedback': /notification|indicator|modal/i,
        'IndexedDB storage': /indexedDB.*open/i,
        'service worker communication': /serviceWorker.*message/i,
        'offline capabilities display': /showOfflineCapabilities|Available offline/i,
        'pending saves management': /pendingSaves|saveSculptureOffline/i
      };
      
      if (patterns[feature] && patterns[feature].test(content)) {
        passed.push(`Offline Manager: ${feature} implemented`);
        console.log(`  ✅ ${feature} found`);
      } else {
        warnings.push(`Offline Manager missing ${feature}`);
        console.log(`  ⚠️  ${feature} not found`);
      }
    });
    
  } else {
    errors.push('OfflineManager.js not found');
    console.log('  ❌ OfflineManager.js not found');
  }
} catch (error) {
  errors.push(`Error reading OfflineManager: ${error.message}`);
}

// Test 3: WebGL Offline Support
console.log('\n🎮 Testing WebGL Offline Support...');

try {
  const webglSupportPath = 'src/misc/WebGLOfflineSupport.js';
  if (fs.existsSync(webglSupportPath)) {
    const content = fs.readFileSync(webglSupportPath, 'utf8');
    
    const webglFeatures = [
      'context loss handling',
      'context restoration',
      'texture caching',
      'buffer preservation',
      'shader preloading',
      'offline validation'
    ];
    
    webglFeatures.forEach(feature => {
      const patterns = {
        'context loss handling': /webglcontextlost|handleContextLoss/i,
        'context restoration': /webglcontextrestored|handleContextRestore/i,
        'texture caching': /cachedTextures|texImage2D/i,
        'buffer preservation': /cachedBuffers|bufferData/i,
        'shader preloading': /preloadOfflineShaders|cachedShaders/i,
        'offline validation': /validateOfflineState/i
      };
      
      if (patterns[feature] && patterns[feature].test(content)) {
        passed.push(`WebGL Support: ${feature} implemented`);
        console.log(`  ✅ ${feature} found`);
      } else {
        warnings.push(`WebGL Support missing ${feature}`);
        console.log(`  ⚠️  ${feature} not found`);
      }
    });
    
  } else {
    errors.push('WebGLOfflineSupport.js not found');
    console.log('  ❌ WebGLOfflineSupport.js not found');
  }
} catch (error) {
  errors.push(`Error reading WebGLOfflineSupport: ${error.message}`);
}

// Test 4: Mobile Optimization
console.log('\n📱 Testing Mobile Optimization...');

try {
  const mobileOptimizerPath = 'src/misc/MobileOptimizer.js';
  if (fs.existsSync(mobileOptimizerPath)) {
    const content = fs.readFileSync(mobileOptimizerPath, 'utf8');
    
    const mobileFeatures = [
      'touch controls',
      'gesture handling',
      'fullscreen support',
      'orientation handling',
      'mobile UI adaptations',
      'performance optimization'
    ];
    
    mobileFeatures.forEach(feature => {
      const patterns = {
        'touch controls': /touchstart|touchmove|touchend/i,
        'gesture handling': /gesturestart|pinch.*zoom/i,
        'fullscreen support': /requestFullscreen|toggleFullscreen/i,
        'orientation handling': /orientationchange|orientation.*lock/i,
        'mobile UI adaptations': /mobile.*styles|@media/i,
        'performance optimization': /optimizeForMobile/i
      };
      
      if (patterns[feature] && patterns[feature].test(content)) {
        passed.push(`Mobile Optimizer: ${feature} implemented`);
        console.log(`  ✅ ${feature} found`);
      } else {
        warnings.push(`Mobile Optimizer missing ${feature}`);
        console.log(`  ⚠️  ${feature} not found`);
      }
    });
    
  } else {
    errors.push('MobileOptimizer.js not found');
    console.log('  ❌ MobileOptimizer.js not found');
  }
} catch (error) {
  errors.push(`Error reading MobileOptimizer: ${error.message}`);
}

// Test 5: Manifest Configuration
console.log('\n📋 Testing PWA Manifest...');

try {
  const manifestPath = 'app/manifest.json';
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    
    // Check offline-related manifest properties
    const manifestChecks = [
      { key: 'display', expected: 'fullscreen', description: 'Fullscreen display mode' },
      { key: 'display_override', expected: Array.isArray, description: 'Display override array' },
      { key: 'offline_enabled', expected: true, description: 'Offline enabled flag' },
      { key: 'features', expected: Array.isArray, description: 'Features array' },
      { key: 'capabilities', expected: Array.isArray, description: 'Capabilities array' },
      { key: 'file_handlers', expected: Array.isArray, description: 'File handlers' }
    ];
    
    manifestChecks.forEach(check => {
      const value = manifest[check.key];
      if (typeof check.expected === 'function') {
        if (check.expected(value)) {
          passed.push(`Manifest: ${check.description} configured`);
          console.log(`  ✅ ${check.description} found`);
        } else {
          warnings.push(`Manifest: ${check.description} not properly configured`);
          console.log(`  ⚠️  ${check.description} missing or invalid`);
        }
      } else if (value === check.expected) {
        passed.push(`Manifest: ${check.description} configured`);
        console.log(`  ✅ ${check.description} set to ${value}`);
      } else {
        warnings.push(`Manifest: ${check.description} not set to ${check.expected}`);
        console.log(`  ⚠️  ${check.description} is ${value}, expected ${check.expected}`);
      }
    });
    
    // Check for offline-specific features
    if (manifest.features && manifest.features.includes('offline-3d-sculpting')) {
      passed.push('Manifest: Offline 3D sculpting feature declared');
      console.log('  ✅ Offline 3D sculpting feature declared');
    } else {
      warnings.push('Manifest: Offline 3D sculpting feature not declared');
      console.log('  ⚠️  Offline 3D sculpting feature not declared');
    }
    
  } else {
    errors.push('Manifest file not found');
    console.log('  ❌ manifest.json not found');
  }
} catch (error) {
  errors.push(`Error reading manifest: ${error.message}`);
}

// Test 6: Essential Assets Availability
console.log('\n🎨 Testing Essential Assets...');

const essentialAssets = [
  'app/resources/matcaps/clay.jpg',
  'app/resources/matcaps/white.jpg', 
  'app/resources/environments/studio_small_01_1k.png',
  'app/resources/alpha/skin.jpg',
  'app/sculptgl.js',
  'app/css/yagui.css'
];

essentialAssets.forEach(asset => {
  if (fs.existsSync(asset)) {
    passed.push(`Essential asset: ${path.basename(asset)} available`);
    console.log(`  ✅ ${path.basename(asset)} found`);
  } else {
    warnings.push(`Essential asset missing: ${asset}`);
    console.log(`  ⚠️  ${path.basename(asset)} not found`);
  }
});

// Test 7: Integration Check
console.log('\n🔗 Testing Integration...');

try {
  const scenePath = 'src/Scene.js';
  if (fs.existsSync(scenePath)) {
    const sceneContent = fs.readFileSync(scenePath, 'utf8');
    
    const integrations = [
      'OfflineManager',
      'WebGLOfflineSupport', 
      'MobileOptimizer'
    ];
    
    integrations.forEach(integration => {
      if (sceneContent.includes(integration)) {
        passed.push(`Integration: ${integration} integrated into Scene`);
        console.log(`  ✅ ${integration} integrated`);
      } else {
        errors.push(`Integration: ${integration} not integrated into Scene`);
        console.log(`  ❌ ${integration} not integrated`);
      }
    });
    
  } else {
    errors.push('Scene.js not found for integration check');
  }
} catch (error) {
  errors.push(`Error checking integration: ${error.message}`);
}

// Summary
console.log('\n📊 Test Summary');
console.log('================');

console.log(`\n✅ Passed Tests: ${passed.length}`);
passed.forEach(test => console.log(`  • ${test}`));

if (warnings.length > 0) {
  console.log(`\n⚠️  Warnings: ${warnings.length}`);
  warnings.forEach(warning => console.log(`  • ${warning}`));
}

if (errors.length > 0) {
  console.log(`\n❌ Errors: ${errors.length}`);
  errors.forEach(error => console.log(`  • ${error}`));
}

// Offline Readiness Score
const totalTests = passed.length + warnings.length + errors.length;
const score = Math.round((passed.length / totalTests) * 100);

console.log(`\n🎯 Offline Readiness Score: ${score}%`);

if (score >= 90) {
  console.log('🎉 Excellent! SculptGL is well-prepared for offline use.');
} else if (score >= 75) {
  console.log('👍 Good! SculptGL has solid offline capabilities with room for improvement.');
} else if (score >= 50) {
  console.log('⚠️  Fair! SculptGL has basic offline support but needs enhancement.');
} else {
  console.log('❌ Poor! SculptGL needs significant offline improvements.');
}

console.log('\n🔧 Next Steps:');
console.log('1. Address any errors found above');
console.log('2. Consider implementing missing warning features');
console.log('3. Test offline functionality in browser dev tools');
console.log('4. Test on actual mobile devices');
console.log('5. Validate PWA installation and offline usage');

process.exit(errors.length > 0 ? 1 : 0);
