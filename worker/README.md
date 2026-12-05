# Creator Studio render gateway

This Worker keeps the Shotstack API key off the public GitHub Pages app. It proxies signed uploads, upload status, render creation and render status.

## Deploy

1. Create a Cloudflare account and install Wrangler on a computer or use the Cloudflare Workers dashboard editor.
2. From this directory, run: npm create cloudflare@latest (if Wrangler is not installed), then authenticate with Cloudflare.
3. Set the two secrets:
   - wrangler secret put SHOTSTACK_API_KEY
   - wrangler secret put APP_ACCESS_TOKEN
4. Deploy from this directory with: npx wrangler deploy
5. Keep SHOTSTACK_ENV=stage for sandbox testing. Change it to v1 only after reviewing Shotstack pricing and enabling a production key.
6. Configure the app with the deployed Worker URL and the same APP_ACCESS_TOKEN.

## Security

- The Worker only accepts the configured ALLOWED_ORIGIN and requires a bearer token.
- The app access token is visible to the person using the browser; this is intended for a personal/private deployment, not a public multi-user SaaS. Use Cloudflare Access or a proper user-authentication layer before public launch.
- SHOTSTACK_API_KEY stays in Worker secrets and is never sent to the browser.
- Uploaded media is transferred directly to Shotstack's Ingest API using a short-lived signed URL. Shotstack documents ingested sources as public-read by direct URL until deleted. Do not upload confidential media. Delete source assets after rendering or use a private storage design if this exposure is unacceptable.
- Review provider pricing, retention and data processing terms before using production mode.

## API

- GET /health
- POST /api/ingest/upload
- GET /api/ingest/sources/:id
- DELETE /api/ingest/sources/:id
- POST /api/render
- GET /api/render/:id

All /api routes require Authorization: Bearer APP_ACCESS_TOKEN. The browser uploads the binary directly to the signed URL returned by the upload endpoint; the API key never reaches the browser.