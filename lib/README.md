# Build helpers

## Purpose

Markdown add-ons for the Eleventy build that keep pages looking the way they did under Jekyll and kramdown.

## How it works

`highlight.js` renders code blocks. `{% highlight lang %}` blocks are turned into fenced code blocks by a Liquid tag in `eleventy.config.js`, and the markdown renderer passes every fenced block here. Prism tokenizes the code, and a Prism `wrap` hook swaps Prism's classes for Pygments short names.

`heading-ids.js` gives each markdown heading a kramdown-style id.

## What must stay true

- Code blocks keep the Pygments class names (`k`, `s2`, `nt` and so on), because `css/code.css` styles those and not Prism's.

- Heading ids follow kramdown's rules, so existing `#anchor` links into the pages on the site still land.

## Gotchas

- A raw HTML block in markdown runs until the next blank line, unlike kramdown. Put a blank line after a block of HTML that is followed by markdown, and no blank lines inside one, such as a form.

- Prism doesn't color CSS numbers or hex colors, so `highlight.js` adds a `number` token to its CSS grammar.
