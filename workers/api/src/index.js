/**
 * Cloudflare Worker for SculptGL API proxy
 * Handles external API calls that require CORS proxying
 */

// CORS headers for all responses
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

// Handle CORS preflight requests
function handleOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders,
  });
}

// Proxy requests to Sketchfab API
async function handleSketchfab(request, path) {
  const url = new URL(request.url);
  const targetUrl = `https://api.sketchfab.com/v2${path}`;
  
  // Clone the request but change the URL
  const modifiedRequest = new Request(targetUrl, {
    method: request.method,
    headers: request.headers,
    body: request.body,
  });

  const response = await fetch(modifiedRequest);
  
  // Clone response and add CORS headers
  const modifiedResponse = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: {
      ...Object.fromEntries(response.headers),
      ...corsHeaders,
    },
  });

  return modifiedResponse;
}

// Proxy requests to Sculpteo API
async function handleSculpteo(request, path) {
  const targetUrl = `https://www.sculpteo.com/en/upload_design/a/3D/`;
  
  const modifiedRequest = new Request(targetUrl, {
    method: request.method,
    headers: request.headers,
    body: request.body,
  });

  const response = await fetch(modifiedRequest);
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: {
      ...Object.fromEntries(response.headers),
      ...corsHeaders,
    },
  });
}

// Proxy requests to Materialise API
async function handleMaterialise(request, path) {
  const targetUrl = `https://i.materialise.com/web-api/tool/20cc0fd6-3cef-4111-a201-0b87026d892c/model`;
  
  const modifiedRequest = new Request(targetUrl, {
    method: request.method,
    headers: request.headers,
    body: request.body,
  });

  const response = await fetch(modifiedRequest);
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: {
      ...Object.fromEntries(response.headers),
      ...corsHeaders,
    },
  });
}

// Proxy requests for external model loading
async function handleProxy(request, path) {
  // Extract the actual URL from the path
  const decodedPath = decodeURIComponent(path.substring(1)); // Remove leading slash
  
  try {
    const response = await fetch(decodedPath, {
      method: 'GET',
      headers: {
        'User-Agent': 'SculptGL/1.0',
      },
    });

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: {
        ...Object.fromEntries(response.headers),
        ...corsHeaders,
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Failed to fetch resource' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });
  }
}

// Main request handler
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return handleOptions();
    }

    // Route requests based on path
    if (path.startsWith('/sketchfab')) {
      return handleSketchfab(request, path.replace('/sketchfab', ''));
    } else if (path.startsWith('/sculpteo')) {
      return handleSculpteo(request, path.replace('/sculpteo', ''));
    } else if (path.startsWith('/materialise')) {
      return handleMaterialise(request, path.replace('/materialise', ''));
    } else if (path.startsWith('/proxy')) {
      return handleProxy(request, path.replace('/proxy', ''));
    }

    // Default response for unmatched routes
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });
  },
};
