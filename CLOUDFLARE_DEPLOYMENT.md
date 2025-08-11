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

### Offline Functionality

- **Core App**: Works offline after first visit
- **Assets**: Cached automatically (textures, environments, etc.)
- **Models**: Local files work offline, external URLs require connection

### Service Worker

- **Cache Strategy**: Cache-first for static assets, network-first for API calls
- **Background Sync**: Saves work when connection is restored
- **Updates**: Automatic updates when new version is deployed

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

## Performance Optimization

### Caching Strategy

- **Static Assets**: 1 year cache with immutable flag
- **HTML**: 1 hour cache
- **Service Worker**: No cache (always fresh)
- **API Responses**: Runtime cache with network fallback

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

- **Service Worker**: Update `CACHE_NAME` for cache busting
- **Manifest**: Update version in `manifest.json`
- **Build**: Increment version in `package.json`

## Support

For issues and questions:

1. Check this deployment guide
2. Review Cloudflare Pages documentation
3. Check browser console for errors
4. Test in incognito mode to rule out cache issues
