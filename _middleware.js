// Handle API requests and security middleware
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  
  // Security headers for all responses
  const securityHeaders = {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  };

  // Check if this is an API request
  if (url.pathname.startsWith('/api/')) {
    // API-specific security headers
    const apiHeaders = {
      ...securityHeaders,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Content-Type': 'application/json'
    };

    // Basic rate limiting
    const ip = request.headers.get('CF-Connecting-IP');
    const rateLimitKey = `rate_limit:${ip}:${url.pathname}`;
    
    try {
      const currentCount = await env.RATE_LIMIT_KV.get(rateLimitKey);
      if (currentCount > 100) { // 100 requests per minute
        return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
          status: 429,
          headers: apiHeaders
        });
      }
      
      await env.RATE_LIMIT_KV.put(rateLimitKey, (parseInt(currentCount) || 0) + 1, { expirationTtl: 60 });
    } catch (error) {
      // If KV fails, continue without rate limiting
      console.error('Rate limiting error:', error);
    }

    // Proxy the API request to your backend
    return fetch(request, {
      headers: {
        ...request.headers,
        'X-Real-IP': ip
      }
    });
  }

  // For non-API requests, try to serve static files
  try {
    // Get static asset from Cloudflare's edge
    const response = await env.ASSETS.fetch(request);
    
    // Add security headers to static responses
    const newResponse = new Response(response.body, response);
    Object.entries(securityHeaders).forEach(([key, value]) => {
      newResponse.headers.set(key, value);
    });
    
    return newResponse;
  } catch (error) {
    // If static asset not found, return the SPA's index.html
    const response = await env.ASSETS.fetch(`${url.origin}/index.html`);
    
    // Add security headers to HTML response
    const newResponse = new Response(response.body, response);
    Object.entries(securityHeaders).forEach(([key, value]) => {
      newResponse.headers.set(key, value);
    });
    
    return newResponse;
  }
}