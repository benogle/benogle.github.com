# benogle.com

Ben Ogle's personal site. Built with [Eleventy](https://www.11ty.dev/) and served by
[Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/).

## Develop

Needs Node 26 or newer (`.nvmrc`).

```
npm install
npm start
```

Then open `http://localhost:8080`.

`npm run preview` builds the site and serves it with Cloudflare's local runtime
(`wrangler dev`), which matches production URL handling (`/about.html` redirects to `/about`).

## Layout

- `_posts/`: blog posts, `YYYY-MM-DD-slug.markdown`. They're served at `/YYYY/MM/DD/slug`.
- `*.markdown`, `projects/`, `index.html`, `posts.html`: pages, served at the same path without the extension.
- `published: false` in a page's or post's front matter keeps it in the repo but off the site.
- `_layouts/`: page templates (Liquid).
- `css/`, `js/`, `images/`, and the icon files at the root: copied to the site as-is.
- `lib/`: build helpers (code highlighting, heading ids).
- `eleventy.config.js`: build config. `wrangler.jsonc`: Cloudflare config.

Code blocks use Jekyll's `{% highlight lang %}...{% endhighlight %}` or fenced code blocks.

## Deploy

Cloudflare Workers Builds is connected to this repo: every push to `master` builds
(`npm run build`) and deploys (`npx wrangler deploy`). Other branches get preview URLs.

## Docs

What the site does, and why, is in [docs/](docs/README.md). The repo keeps them current with [Living Spec](https://github.com/benogle/living-spec).
