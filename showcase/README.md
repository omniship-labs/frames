# Showcase server

Stores frames people choose to share. Built for Cloudflare's free plan (one
Worker, one D1 database). It keeps the recipe, a name and an optional maker
name. Pictures are never sent. Nothing shows until it is approved.

The site and the showcase are one Worker, set up in `wrangler.toml` at the top of
the repo. Not deployed yet. To put it live:

    npx wrangler d1 create frame-maker        # put the id in wrangler.toml
    npx wrangler d1 execute frame-maker --remote --file showcase/schema.sql
    npx wrangler secret put REVIEW_KEY        # who can approve
    npx wrangler secret put SALT              # any long random text
    npx wrangler deploy

The app offers sharing only at the address in the `showcase` meta tag in
`index.html`, which must match `SITE` in `wrangler.toml`.
