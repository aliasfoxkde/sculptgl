/**
 * PWA and Cloudflare Integration Test Script
 * Validates the setup before deployment
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Testing SculptGL PWA and Cloudflare Setup...\n');

let errors = [];
let warnings = [];

// Test 1: Check required files exist
console.log('📁 Checking required files...');

const requiredFiles = [
  'app/manifest.json',
  'app/sw.js',
  'wrangler.toml',
  '_redirects',
  '_headers',
  'workers/api/src/index.js',
  'workers/api/wrangler.toml',
  'src/misc/ApiConfig.js'
];

requiredFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`  ✅ ${file}`);
  } else {
    errors.push(`Missing required file: ${file}`);
    console.log(`  ❌ ${file}`);
  }
});

// Test 2: Validate manifest.json
console.log('\n📱 Validating PWA manifest...');

try {
  const manifestPath = 'app/manifest.json';
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    
    // Check required fields
    const requiredFields = ['name', 'short_name', 'start_url', 'display', 'icons'];
    requiredFields.forEach(field => {
      if (manifest[field]) {
        console.log(`  ✅ ${field}: ${typeof manifest[field] === 'object' ? 'configured' : manifest[field]}`);
      } else {
        errors.push(`Manifest missing required field: ${field}`);
        console.log(`  ❌ ${field}: missing`);
      }
    });
    
    // Check icons
    if (manifest.icons && manifest.icons.length > 0) {
      console.log(`  ✅ Icons: ${manifest.icons.length} configured`);
      
      // Check if icon files exist
      manifest.icons.forEach(icon => {
        const iconPath = path.join('app', icon.src);
        if (!fs.existsSync(iconPath)) {
          warnings.push(`Icon file missing: ${iconPath}`);
        }
      });
    } else {
      errors.push('No icons configured in manifest');
    }
  }
} catch (error) {
  errors.push(`Invalid manifest.json: ${error.message}`);
}

// Test 3: Check service worker
console.log('\n🔧 Checking service worker...');

try {
  const swPath = 'app/sw.js';
  if (fs.existsSync(swPath)) {
    const swContent = fs.readFileSync(swPath, 'utf8');
    
    // Check for required service worker features
    const requiredFeatures = [
      'install',
      'activate', 
      'fetch',
      'caches.open',
      'cache.addAll'
    ];
    
    requiredFeatures.forEach(feature => {
      if (swContent.includes(feature)) {
        console.log(`  ✅ ${feature} event/method found`);
      } else {
        warnings.push(`Service worker missing ${feature} functionality`);
        console.log(`  ⚠️  ${feature} not found`);
      }
    });
  }
} catch (error) {
  errors.push(`Error reading service worker: ${error.message}`);
}

// Test 4: Check Cloudflare Worker
console.log('\n☁️  Checking Cloudflare Worker...');

try {
  const workerPath = 'workers/api/src/index.js';
  if (fs.existsSync(workerPath)) {
    const workerContent = fs.readFileSync(workerPath, 'utf8');
    
    // Check for required API endpoints
    const requiredEndpoints = [
      'sketchfab',
      'sculpteo',
      'materialise',
      'proxy'
    ];
    
    requiredEndpoints.forEach(endpoint => {
      if (workerContent.includes(endpoint)) {
        console.log(`  ✅ ${endpoint} endpoint configured`);
      } else {
        warnings.push(`Worker missing ${endpoint} endpoint`);
        console.log(`  ⚠️  ${endpoint} endpoint not found`);
      }
    });
    
    // Check CORS headers
    if (workerContent.includes('Access-Control-Allow-Origin')) {
      console.log('  ✅ CORS headers configured');
    } else {
      errors.push('Worker missing CORS headers');
      console.log('  ❌ CORS headers missing');
    }
  }
} catch (error) {
  errors.push(`Error reading Cloudflare Worker: ${error.message}`);
}

// Test 5: Check build configuration
console.log('\n🔨 Checking build configuration...');

try {
  const packagePath = 'package.json';
  if (fs.existsSync(packagePath)) {
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    
    // Check for Cloudflare-specific scripts
    const requiredScripts = [
      'build:cloudflare',
      'deploy:worker',
      'preview'
    ];
    
    requiredScripts.forEach(script => {
      if (packageJson.scripts && packageJson.scripts[script]) {
        console.log(`  ✅ ${script} script configured`);
      } else {
        warnings.push(`Missing npm script: ${script}`);
        console.log(`  ⚠️  ${script} script missing`);
      }
    });
  }
} catch (error) {
  errors.push(`Error reading package.json: ${error.message}`);
}

// Test 6: Check HTML templates
console.log('\n📄 Checking HTML templates...');

const htmlTemplates = [
  'tools/index.release.html',
  'tools/index.dev.html',
  'app/index.html'
];

htmlTemplates.forEach(template => {
  if (fs.existsSync(template)) {
    const content = fs.readFileSync(template, 'utf8');

    // Check for PWA meta tags
    const pwaFeatures = [
      'manifest.json',
      'viewport',
      'theme-color',
      'apple-mobile-web-app'
    ];

    let foundFeatures = 0;
    pwaFeatures.forEach(feature => {
      if (content.includes(feature)) {
        foundFeatures++;
      }
    });

    if (foundFeatures >= 3) {
      console.log(`  ✅ ${template}: PWA features configured`);
    } else {
      warnings.push(`${template}: Missing PWA meta tags`);
      console.log(`  ⚠️  ${template}: Limited PWA features`);
    }
  }
});

// Test 7: Check Cloudflare Pages configuration
console.log('\n☁️  Checking Cloudflare Pages configuration...');

try {
  // Check _redirects syntax
  const redirectsPath = '_redirects';
  if (fs.existsSync(redirectsPath)) {
    const redirectsContent = fs.readFileSync(redirectsPath, 'utf8');

    // Check for problematic patterns
    if (redirectsContent.includes('https://')) {
      warnings.push('_redirects contains external URLs (not supported in local dev)');
    }

    if (redirectsContent.includes('/* /index.html 200')) {
      warnings.push('_redirects may have infinite loop with SPA fallback');
    }

    console.log('  ✅ _redirects file syntax appears valid');
  }

  // Check _headers
  const headersPath = '_headers';
  if (fs.existsSync(headersPath)) {
    console.log('  ✅ _headers file present');
  }

  // Check 404.html
  if (fs.existsSync('app/404.html')) {
    console.log('  ✅ 404.html page configured');
  } else {
    warnings.push('Missing 404.html for API fallbacks');
  }

} catch (error) {
  errors.push(`Error checking Cloudflare configuration: ${error.message}`);
}

// Test 8: Check bundle size and performance
console.log('\n⚡ Checking performance configuration...');

try {
  const webpackPath = 'webpack.config.js';
  if (fs.existsSync(webpackPath)) {
    const webpackContent = fs.readFileSync(webpackPath, 'utf8');

    if (webpackContent.includes('splitChunks')) {
      console.log('  ✅ Code splitting configured');
    } else {
      warnings.push('Code splitting not configured - may have large bundles');
    }

    if (webpackContent.includes('performance')) {
      console.log('  ✅ Performance hints configured');
    } else {
      warnings.push('Performance hints not configured');
    }
  }
} catch (error) {
  warnings.push(`Could not check webpack performance config: ${error.message}`);
}

// Summary
console.log('\n📊 Test Summary');
console.log('================');

if (errors.length === 0 && warnings.length === 0) {
  console.log('🎉 All tests passed! Ready for deployment.');
} else {
  if (errors.length > 0) {
    console.log(`\n❌ ${errors.length} Error(s):`);
    errors.forEach(error => console.log(`   • ${error}`));
  }
  
  if (warnings.length > 0) {
    console.log(`\n⚠️  ${warnings.length} Warning(s):`);
    warnings.forEach(warning => console.log(`   • ${warning}`));
  }
  
  console.log('\n📋 Next Steps:');
  if (errors.length > 0) {
    console.log('   1. Fix all errors before deployment');
  }
  if (warnings.length > 0) {
    console.log('   2. Address warnings for optimal experience');
  }
  console.log('   3. Run tests again: node scripts/test-pwa.js');
  console.log('   4. Generate icons: node scripts/generate-icons.js');
  console.log('   5. Build for production: npm run build:cloudflare');
}

console.log('\n📚 For deployment instructions, see: CLOUDFLARE_DEPLOYMENT.md');

// Exit with error code if there are errors
process.exit(errors.length > 0 ? 1 : 0);
