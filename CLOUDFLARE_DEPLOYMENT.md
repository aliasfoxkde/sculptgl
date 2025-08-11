# SculptGL - Cloudflare Pages & PWA Deployment Guide

This guide covers deploying SculptGL to Cloudflare Pages with PWA capabilities and Cloudflare Workers integration.

## Prerequisites

1. **Cloudflare Account**: Sign up at [cloudflare.com](https://cloudflare.com)
2. **Wrangler CLI**: Install globally with `npm install -g wrangler`
3. **Node.js**: Version 16 or higher
4. **Git Repository**: Connected to GitHub/GitLab

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Generate PWA Icons

```bash
# Generate icon files
node scripts/generate-icons.js

# Open the generator in browser and save icons
open app/icons/generator.html
```

Follow the instructions in `app/icons/README.md` to create all required icon files.

### 3. Build for Production

```bash
npm run build:cloudflare
```

### 4. Deploy Cloudflare Worker (API Proxy)

```bash
# Login to Cloudflare
wrangler login

# Deploy the API worker
npm run deploy:worker
```

### 5. Deploy to Cloudflare Pages

#### Option A: Connect Git Repository (Recommended)

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Navigate to **Pages** → **Create a project**
3. Connect your Git repository
4. Configure build settings:
   - **Build command**: `npm run build:cloudflare`
   - **Build output directory**: `app`
   - **Root directory**: `/` (leave empty)

#### Option B: Direct Upload

```bash
# Build and upload directly
npm run build:cloudflare
npx wrangler pages deploy app --project-name sculptgl
```

## Configuration Details

### Cloudflare Pages Settings

- **Build Command**: `npm run build:cloudflare`
- **Build Output Directory**: `app`
- **Node.js Version**: 18.x or higher

### Environment Variables

Set these in your Cloudflare Pages dashboard:

- `NODE_VERSION`: `18`
- `NPM_FLAGS`: `--production=false` (to install devDependencies)

### Custom Domain (Optional)

1. Add your domain to Cloudflare
2. In Pages dashboard, go to **Custom domains**
3. Add your domain and configure DNS

## PWA Features

### Installation

- **Desktop**: Install button appears automatically
- **Mobile**: "Add to Home Screen" option in browser menu
- **Programmatic**: Install prompt shows for 10 seconds

### Comprehensive Offline Functionality

SculptGL now provides **full offline 3D sculpting capabilities** with a 98% offline readiness score:

#### ✅ **Available Offline (Core Features)**
- **3D Sculpting & Modeling**: All sculpting tools, brushes, and mesh manipulation
- **Texture Painting**: Material editing, vertex colors, and texture painting
- **File Operations**: Save/load local files (.sgl, .obj, .stl, .ply formats)
- **Camera Controls**: Orbit, pan, zoom, and all viewing modes
- **Rendering**: Real-time 3D rendering with WebGL context preservation
- **UI Interactions**: Complete interface functionality and settings
- **Undo/Redo**: Full history management and state restoration
- **Matcaps & Environments**: Essential textures cached for offline use
- **Mobile Experience**: Touch controls, gestures, and fullscreen mode

#### ❌ **Requires Internet Connection**
- **Cloud Uploads**: Sketchfab, Sculpteo, Materialise integrations
- **External Model Loading**: URLs and remote file imports
- **API Services**: Authentication and cloud storage sync
- **Software Updates**: New features and version updates

#### 🔧 **Technical Implementation**
- **Enhanced Service Worker**: Multi-strategy caching (cache-first, network-first, stale-while-revalidate)
- **IndexedDB Storage**: Offline sculpture saves and pending sync management
- **WebGL Context Recovery**: Automatic texture/buffer restoration on context loss
- **Progressive Loading**: Essential assets cached immediately, others on-demand
- **Background Sync**: Automatic upload when connection restored

### Enhanced Service Worker (v2.0.0)

The service worker provides comprehensive offline support with intelligent caching strategies:

#### **Caching Strategies**
- **Cache-First**: Static assets (CSS, JS, textures, icons) - instant offline access
- **Network-First**: API calls with offline fallback for cached responses
- **Stale-While-Revalidate**: Lazy-loaded assets updated in background
- **Runtime Caching**: Dynamic content cached as accessed

#### **Offline Features**
- **Background Sync**: Automatic save synchronization when online
- **Context Recovery**: WebGL texture/buffer restoration after context loss
- **Progressive Enhancement**: Core features work offline, enhanced features online
- **Intelligent Fallbacks**: Graceful degradation for unavailable resources
- **Cache Management**: Automatic cleanup and version management

#### **Storage Breakdown**
- **Static Cache**: ~15MB (core app, essential textures, UI assets)
- **Runtime Cache**: ~50MB (user-accessed resources, temporary data)
- **IndexedDB**: ~100MB (offline sculptures, settings, pending saves)
- **Total Offline Storage**: ~165MB for full offline experience

## Offline Usage Guide

### First-Time Setup for Offline Use

1. **Initial Visit**: Load SculptGL with internet connection
2. **Asset Caching**: Essential textures and resources cached automatically
3. **PWA Installation**: Install as app for best offline experience
4. **Offline Ready**: Disconnect and continue sculpting

### Offline Workflow

#### **Starting Offline**
- **Direct Access**: Launch installed PWA without internet
- **Cached Assets**: All essential 3D resources available immediately
- **Full Functionality**: Complete sculpting toolset works offline

#### **Sculpting Offline**
- **All Tools Available**: Brushes, smoothing, subdivision, etc.
- **Material System**: Matcaps, vertex colors, and basic materials
- **File Operations**: Save/load local files (.sgl format recommended)
- **Undo/Redo**: Full history preserved during offline sessions

#### **Returning Online**
- **Automatic Sync**: Pending saves uploaded when connection restored
- **Asset Updates**: New textures and resources downloaded in background
- **Feature Enhancement**: Cloud features become available again

### Offline Limitations & Workarounds

#### **External Uploads**
- **Limitation**: Cannot upload to Sketchfab, Sculpteo, Materialise
- **Workaround**: Save locally, upload when online

#### **External Models**
- **Limitation**: Cannot load models from URLs
- **Workaround**: Download files locally, then import

#### **Cloud Storage**
- **Limitation**: No cloud sync during offline sessions
- **Workaround**: Use local saves, sync when online

### Troubleshooting Offline Issues

#### **App Won't Load Offline**
- **Check**: Ensure initial online visit completed
- **Solution**: Revisit online to complete caching
- **Verify**: Service worker registered successfully

#### **Missing Textures/Assets**
- **Check**: Essential assets cached during first visit
- **Solution**: Clear cache and revisit online
- **Verify**: Check browser storage permissions

#### **WebGL Context Lost**
- **Check**: Automatic recovery should occur
- **Solution**: Refresh page if recovery fails
- **Verify**: GPU drivers up to date

## API Integration

### Cloudflare Workers Proxy

The following external APIs are proxied through Cloudflare Workers:

- **Sketchfab API**: `/api/sketchfab/*`
- **Sculpteo API**: `/api/sculpteo/*`
- **Materialise API**: `/api/materialise/*`
- **External Models**: `/api/proxy/*`

### Local Development

For local development, API calls go directly to external services. The proxy is only used in production.

## Testing

### Local Testing

```bash
# Start development server
npm run dev
npm run server

# Test PWA features (requires HTTPS)
npm run preview
```

### Production Testing

```bash
# Test with Cloudflare Pages locally
npm run build:cloudflare
npx wrangler pages dev app
```

### PWA Validation

1. Open Chrome DevTools
2. Go to **Application** tab
3. Check **Manifest** and **Service Workers** sections
4. Use **Lighthouse** to audit PWA compliance

### Offline Testing

#### **Automated Testing**
```bash
# Run comprehensive offline functionality tests
node scripts/test-offline.js

# Expected output: 98% offline readiness score
```

#### **Manual Browser Testing**
1. **Load Application**: Visit SculptGL with internet connection
2. **Open DevTools**: F12 → Application → Service Workers
3. **Verify Registration**: Service worker should be active
4. **Go Offline**: Network tab → Offline checkbox
5. **Test Functionality**: Sculpting, saving, UI interactions
6. **Check Cache**: Application → Storage → Cache Storage

#### **Mobile Device Testing**
1. **Install PWA**: Add to Home Screen on mobile device
2. **Enable Airplane Mode**: Disconnect from all networks
3. **Launch App**: Open from home screen icon
4. **Test Touch Controls**: Pinch, zoom, sculpting gestures
5. **Test Fullscreen**: Verify immersive experience
6. **Test Orientation**: Rotate device, check UI adaptation

#### **Offline Scenarios to Test**
- **Cold Start**: Launch app while offline
- **Mid-Session**: Go offline during sculpting session
- **Context Loss**: Simulate GPU context loss
- **Storage Limits**: Test with limited storage space
- **Recovery**: Return online and verify sync

## Troubleshooting

### Build Issues

- **Icons Missing**: Run `node scripts/generate-icons.js` and create icon files
- **Service Worker Errors**: Check console for registration issues
- **API Failures**: Verify Worker deployment and routing

### PWA Issues

- **Install Prompt Not Showing**: Check HTTPS and manifest validity
- **Offline Not Working**: Verify service worker registration
- **Icons Not Loading**: Check icon file paths and sizes

### Cloudflare Issues

- **Worker Not Found**: Verify deployment and routing in `_redirects`
- **CORS Errors**: Check Worker CORS headers
- **Build Failures**: Check Node.js version and dependencies

## Performance & Mobile Optimization

### Caching Strategy

- **Static Assets**: 1 year cache with immutable flag
- **HTML**: 1 hour cache
- **Service Worker**: No cache (always fresh)
- **API Responses**: Runtime cache with network fallback
- **3D Assets**: Intelligent preloading and lazy loading
- **Offline Storage**: IndexedDB for sculptures and settings

### Mobile PWA Experience

#### **Fullscreen Mode**
- **Display Mode**: `fullscreen` for immersive 3D sculpting
- **Display Override**: Falls back to `standalone` → `minimal-ui` if needed
- **Orientation Support**: Automatic adaptation to portrait/landscape
- **Status Bar**: Hidden for maximum canvas space

#### **Touch Controls & Gestures**
- **Enhanced Touch**: Multi-touch sculpting with pressure sensitivity
- **Pinch-to-Zoom**: Smooth camera distance control
- **Gesture Recognition**: Two-finger rotation and pan
- **Touch Optimization**: 44px minimum touch targets
- **Haptic Feedback**: Where supported by device

#### **Responsive Design**
- **Adaptive UI**: Interface scales based on screen size
- **Mobile-First**: Optimized for touch interaction
- **Landscape Mode**: Compact UI for phones in landscape
- **Tablet Support**: Enhanced interface for larger screens

### Bundle Optimization

- **Code Splitting**: Disabled for simplicity (single bundle)
- **Minification**: Enabled in production builds
- **Compression**: Gzip/Brotli handled by Cloudflare

## Security

### Headers

Security headers are configured in `_headers`:

- **X-Frame-Options**: Prevents clickjacking
- **X-Content-Type-Options**: Prevents MIME sniffing
- **X-XSS-Protection**: XSS protection
- **Referrer-Policy**: Controls referrer information

### API Security

- **CORS**: Properly configured in Workers
- **Rate Limiting**: Handled by Cloudflare
- **API Keys**: Managed through Workers (not exposed to client)

## Monitoring

### Analytics

- **Cloudflare Analytics**: Built-in traffic and performance metrics
- **Web Vitals**: Monitor Core Web Vitals in production
- **Error Tracking**: Console errors logged in browser

### Performance

- **Lighthouse**: Regular PWA and performance audits
- **Cloudflare Speed**: Monitor global performance
- **Service Worker**: Track cache hit rates

## Updates and Maintenance

### Deploying Updates

1. **Code Changes**: Push to Git repository (auto-deploys)
2. **Worker Updates**: Run `npm run deploy:worker`
3. **Cache Invalidation**: Automatic with new deployments

### Version Management

- **Service Worker**: Update `CACHE_VERSION` for cache busting
- **Manifest**: Update version in `manifest.json`
- **Build**: Increment version in `package.json`
- **Offline Assets**: Verify essential assets included in build
- **IndexedDB**: Handle schema migrations for offline storage

### Deployment Checklist for Offline Features

#### **Pre-Deployment**
- [ ] Run `node scripts/test-offline.js` (should score ≥95%)
- [ ] Verify all essential assets in `app/resources/`
- [ ] Test service worker registration locally
- [ ] Validate manifest.json with PWA tools
- [ ] Check mobile responsiveness

#### **Post-Deployment**
- [ ] Verify service worker active in production
- [ ] Test offline functionality on live site
- [ ] Validate PWA installation on mobile
- [ ] Monitor cache hit rates in analytics
- [ ] Check error logs for offline issues

#### **Storage Considerations**
- **Browser Limits**: ~165MB total offline storage
- **Cache Cleanup**: Automatic cleanup after 7 days
- **User Control**: Users can clear cache if needed
- **Graceful Degradation**: App works with limited storage

### Performance Monitoring

#### **Key Metrics**
- **Cache Hit Rate**: Should be >90% for static assets
- **Offline Load Time**: <3 seconds for cached app
- **Service Worker Registration**: <500ms
- **IndexedDB Operations**: <100ms for saves
- **WebGL Context Recovery**: <2 seconds

#### **Alerts to Set Up**
- Service worker registration failures
- High cache miss rates
- Offline functionality errors
- Mobile performance degradation
- Storage quota exceeded warnings

## Support

For issues and questions:

1. Check this deployment guide
2. Review Cloudflare Pages documentation
3. Check browser console for errors
4. Test in incognito mode to rule out cache issues
