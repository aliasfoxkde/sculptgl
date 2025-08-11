/**
 * API Configuration for SculptGL
 * Handles routing API calls through Cloudflare Workers when deployed
 */

var ApiConfig = {};

// Detect if we're running on Cloudflare Pages
ApiConfig.isCloudflarePages = function() {
  return window.location.hostname.includes('.pages.dev') ||
         window.location.hostname.includes('sculptgl.') ||
         (window.location.protocol === 'https:' &&
          window.location.hostname !== 'localhost' &&
          window.location.hostname !== '127.0.0.1' &&
          !window.location.hostname.includes('localhost'));
};

// Detect if we're in local development
ApiConfig.isLocalDevelopment = function() {
  return window.location.hostname === 'localhost' ||
         window.location.hostname === '127.0.0.1' ||
         window.location.hostname.includes('localhost') ||
         window.location.port === '8080' ||
         window.location.port === '8788'; // Wrangler dev port
};

// Get the base URL for API calls
ApiConfig.getApiBaseUrl = function() {
  if (ApiConfig.isCloudflarePages() && !ApiConfig.isLocalDevelopment()) {
    return '/api'; // Use Cloudflare Workers proxy in production
  }
  return ''; // Use direct URLs for local development
};

// Get the full API URL for a specific service
ApiConfig.getApiUrl = function(service, path) {
  var baseUrl = ApiConfig.getApiBaseUrl();
  if (baseUrl) {
    return baseUrl + '/' + service + (path || '');
  }
  
  // Fallback to direct URLs for local development
  switch (service) {
    case 'sketchfab':
      return 'https://api.sketchfab.com/v2' + (path || '');
    case 'sculpteo':
      return 'https://www.sculpteo.com/en/upload_design/a/3D/';
    case 'materialise':
      return 'https://i.materialise.com/web-api/tool/20cc0fd6-3cef-4111-a201-0b87026d892c/model';
    case 'proxy':
      return path; // Direct URL for local development
    default:
      return '';
  }
};

// Proxy external model URLs through Cloudflare Workers
ApiConfig.getProxyUrl = function(originalUrl) {
  if (ApiConfig.isCloudflarePages() && !ApiConfig.isLocalDevelopment()) {
    return ApiConfig.getApiUrl('proxy', '/' + encodeURIComponent(originalUrl));
  }
  return originalUrl; // Direct URL for local development
};

// Handle API errors gracefully in development
ApiConfig.handleApiError = function(error, service) {
  if (ApiConfig.isLocalDevelopment()) {
    console.warn(`API service "${service}" not available in local development:`, error);
    return {
      error: 'Service not available in development',
      service: service,
      development: true
    };
  }
  throw error;
};

export default ApiConfig;
