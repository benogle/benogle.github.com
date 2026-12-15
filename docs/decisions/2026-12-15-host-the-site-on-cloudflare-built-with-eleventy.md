# Host the site on Cloudflare, built with Eleventy

2026-12-15 · Ben · technical · accepted

- **Context.** The site was a 2017 Jekyll build on GitHub Pages, and the domain's DNS had just moved to Cloudflare.
- **Why.** Cloudflare already holds the DNS and the HTTPS certificate, so serving from Cloudflare Workers static assets puts hosting, DNS and HTTPS in one account and gives every branch a preview URL. Eleventy reads the existing Liquid layouts and markdown as they are, on a current Node toolchain.
- **Rejected.** Staying on GitHub Pages behind the Cloudflare proxy: it pins an old Jekyll and Ruby, runs no custom plugins, and GitHub can't renew its own certificate while Cloudflare proxies the domain. Astro: it would mean rewriting every layout to keep the same look.
