# Redirects plugin

## Purpose

Generates a page at each address listed under `redirects` in a post's front matter, and sends the visitor on to the post. The addresses are the post's old WordPress URLs.

## How it works

It runs only when `redirects: true` is set in `_config.yml`. Each generated page is an `index.html` at the old address, built from the `redirect` layout, which refreshes to the post at once.

## What must stay true

- The redirect layout appends `.html` to the post's id, so it depends on the date permalink. Change the permalink and every redirect breaks.

## Gotchas

- GitHub Pages builds in safe mode and doesn't run custom plugins, so on GitHub Pages this plugin never runs and the old addresses aren't generated. It runs only in a local build or a host that runs Jekyll itself.
