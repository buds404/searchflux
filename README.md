# SearchFlux website

Static marketing site for SearchFlux: visibility in an ever-changing search landscape.

## Structure

- `site/` is the whole website. No build step.
- `site/config.js` holds the one setting you may need: `contactEmail`. Leave it empty to use the contact form.
- `site/_headers` sets the security headers on Netlify.
- Forms (early access and contact) use Netlify Forms. Entries appear in the Netlify dashboard under Forms.

## Run locally

Any static server works, for example:

    npx serve site

## Deploy

Netlify builds nothing and publishes `site/` (see `netlify.toml`). Every push to `main` goes live.

## Fonts

Switzer (Indian Type Foundry, ITF Free Font License, fontshare.com) and JetBrains Mono (SIL OFL 1.1). See `site/fonts/README.txt`.
