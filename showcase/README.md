# Showcase server

Stores frames people choose to share. Built for Cloudflare's free plan (one
Worker, one D1 database). It keeps the recipe, a name and an optional maker
name. Pictures are never sent. Nothing shows until it is approved.

The site itself is on GitHub Pages, which can't store anything, so the showcase is
off. This Worker can serve both, set up in `wrangler.toml` at the top of the repo.
Not deployed. To put it live:

    npx wrangler d1 create frames             # put the id in wrangler.toml
    npx wrangler d1 execute frames --remote --file showcase/schema.sql
    npx wrangler secret put REVIEW_KEY        # who can approve
    npx wrangler secret put SALT              # any long random text
    npm run build && npx wrangler deploy

The app offers sharing only at the address in the `showcase` meta tag in
`index.html`, empty for now, which must match `SITE` in `wrangler.toml`.
