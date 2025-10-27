# Cloudflare Pages Deployment Guide

## Prerequisites

1. Node.js 18 or later installed
2. npm or yarn package manager
3. Cloudflare account
4. Git repository with your code

## Setup Steps

1. Install Dependencies:
```bash
npm install
```

2. Install Wrangler (Cloudflare CLI):
```bash
npm install -g wrangler
```

3. Login to Cloudflare:
```bash
wrangler login
```

## Local Testing

1. Build the project locally:
```bash
npm run build
```

2. Preview the build:
```bash
npm run preview
```

## Deployment Steps

### Automated Deployment (CI/CD)

1. Add these secrets to your GitHub repository:
   - CLOUDFLARE_API_TOKEN
   - CLOUDFLARE_ACCOUNT_ID

2. Push to main branch to trigger deployment:
```bash
git add .
git commit -m "Update application"
git push origin main
```

3. Monitor deployment in:
   - GitHub Actions tab
   - Cloudflare Pages dashboard

### Method 1: Direct from Git (Recommended)

1. Go to Cloudflare Dashboard
2. Navigate to Pages
3. Click "Create a project"
4. Connect your Git repository
5. Configure build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `/`
   - Environment variables:
     - NODE_VERSION: 18
     - NODE_ENV: production

### Method 2: Manual Deployment

1. Build the project:
```bash
npm run build
```

2. Deploy using Wrangler:
```bash
npm run pages:deploy
```

## Troubleshooting

1. If build fails:
   - Check Node.js version in Pages settings
   - Verify all dependencies are listed in package.json
   - Check build logs for specific errors

2. If routes don't work:
   - Verify _routes.json is being copied to dist folder
   - Check redirects in pages.toml

3. If assets are missing:
   - Confirm assets are in the correct directory
   - Check build output directory structure

4. If API calls fail:
   - Verify API routes in _routes.json
   - Check CORS settings
   - Confirm environment variables

## Environment Variables

Required environment variables in Cloudflare Pages dashboard:

```
NODE_VERSION=18
NODE_ENV=production
```

## Post-Deployment Verification

1. Visit your deployed site
2. Test all navigation routes
3. Verify API functionality
4. Check asset loading
5. Test user authentication
6. Verify admin dashboard access

## Common Issues and Solutions

1. **Build Fails**
   - Solution: Add `NPM_FLAGS="--legacy-peer-deps"` to environment variables

2. **404 on Routes**
   - Solution: Check _routes.json and verify SPA redirect is working

3. **Assets Not Loading**
   - Solution: Verify asset paths are relative to root

4. **API Calls Failing**
   - Solution: Update API routes in _routes.json and check CORS settings

5. **Environment Variables Missing**
   - Solution: Add them in Cloudflare Pages dashboard under Settings > Environment variables