# SPA Redirect Setup Guide

This guide explains how to configure redirects for the Life Care Salon SPA to prevent "Page not found" errors when refreshing the browser.

## Problem
When users refresh the browser on any route (e.g., `/customers`, `/services`, `/inventory`), they get a "Page not found" error because the server doesn't know about these client-side routes.

## Solution
Configure the web server to redirect all routes to `index.html` so React Router can handle the routing.

## Files Created

### 1. `public/_redirects` (Netlify)
```
/*    /index.html   200
```
- Used by Netlify hosting
- Redirects all routes to index.html with 200 status

### 2. `vercel.json` (Vercel)
```json
{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```
- Used by Vercel hosting
- Rewrites all routes to index.html

### 3. `netlify.toml` (Netlify Alternative)
```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```
- Alternative Netlify configuration
- More detailed configuration options

### 4. `.htaccess` (Apache)
```
Options -MultiViews
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^ index.html [QSA,L]
```
- Used by Apache servers
- Only redirects if file doesn't exist

### 5. `vite.config.ts` (Development)
```typescript
server: {
  historyApiFallback: true,
}
```
- Enables history API fallback in development
- Prevents 404 errors during development

## How It Works

1. **User visits** `/customers` directly or refreshes the page
2. **Server looks** for `/customers` file (doesn't exist)
3. **Redirect rule** catches the request
4. **Server serves** `index.html` instead
5. **React Router** takes over and shows the correct page

## Testing

1. **Development**: Run `npm run dev` and test refreshing on different routes
2. **Production**: Deploy and test refreshing on different routes
3. **Direct URLs**: Test accessing URLs directly (e.g., `yoursite.com/customers`)

## Hosting Platform Support

- ✅ **Netlify**: Uses `_redirects` or `netlify.toml`
- ✅ **Vercel**: Uses `vercel.json`
- ✅ **Apache**: Uses `.htaccess`
- ✅ **Nginx**: Requires server configuration
- ✅ **GitHub Pages**: Uses `_redirects` in `public/` folder

## Additional Notes

- The redirects only affect routes that don't correspond to actual files
- Static assets (CSS, JS, images) are served normally
- API routes (if any) should be handled before the SPA redirect
- This is a standard pattern for all React SPAs

## Troubleshooting

If redirects don't work:
1. Check file placement (should be in project root)
2. Verify hosting platform supports the configuration
3. Check server logs for errors
4. Test with different browsers
5. Clear browser cache

The redirects are now configured for all major hosting platforms!













