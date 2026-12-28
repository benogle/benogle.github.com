import markdownIt from "markdown-it";
import { highlight } from "./lib/highlight.js";
import { headingIds } from "./lib/heading-ids.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function (eleventyConfig) {
  // Content is still written as `.markdown` files, like it was under Jekyll.
  eleventyConfig.addExtension("markdown", { key: "md" });
  eleventyConfig.addTemplateFormats("markdown");

  // Repo files that are not part of the site.
  for (const glob of [
    "README.md",
    "AGENTS.md",
    "CLAUDE.md",
    "docs/**",
    "lib/**",
    "_attachments/**",
    ".livingspec/**",
    ".claude/**",
    ".github/**",
  ]) {
    eleventyConfig.ignores.add(glob);
  }

  // `published: false` in a page's front matter keeps its source here but off the site.
  eleventyConfig.addPreprocessor("unpublished", "*", (data) => {
    if (data.published === false) return false;
  });

  eleventyConfig.addPassthroughCopy("css");
  eleventyConfig.addPassthroughCopy("js");
  eleventyConfig.addPassthroughCopy("images");
  for (const icon of ["favicon.ico", "favicon.svg", "apple-touch-icon.png"]) {
    eleventyConfig.addPassthroughCopy(icon);
  }

  // Every page keeps the URL it had under Jekyll: about.markdown -> /about.html
  eleventyConfig.addGlobalData("permalink", () => (data) =>
    `${data.page.filePathStem}.${data.page.outputFileExtension}`
  );

  eleventyConfig.addCollection("posts", (api) => api.getFilteredByGlob("_posts/*.markdown"));

  // Markdown: close to kramdown's defaults (raw HTML, smart quotes, heading ids).
  const md = markdownIt({ html: true, typographer: true }).use(headingIds);
  md.renderer.rules.fence = (tokens, idx) => highlight(tokens[idx].content, tokens[idx].info);
  eleventyConfig.setLibrary("md", md);

  // Jekyll's `{% highlight lang %}...{% endhighlight %}` block. It turns the
  // raw block into a fenced code block, which the markdown renderer highlights.
  eleventyConfig.addLiquidTag("highlight", () => ({
    parse(tagToken, remainTokens) {
      this.lang = tagToken.args.trim();
      this.raw = [];
      let token;
      while ((token = remainTokens.shift())) {
        if (token.name === "endhighlight") return;
        this.raw.push(token.getText());
      }
      throw new Error(`{% highlight ${this.lang} %} is missing {% endhighlight %}`);
    },
    render() {
      const code = this.raw.join("").replace(/^\n/, "").replace(/\n$/, "");
      return `\n~~~~~~~~ ${this.lang}\n${code}\n~~~~~~~~\n`;
    },
  }));

  // Dates come from post filenames (UTC); render them in UTC everywhere.
  eleventyConfig.setLiquidOptions({ timezoneOffset: 0 });
  eleventyConfig.addFilter("date_to_string", (date) => {
    const d = new Date(date);
    return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  });

  // Cloudflare serves /about.html at /about, so link there directly instead
  // of bouncing every click through a redirect.
  eleventyConfig.addTransform("clean-urls", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    return content.replace(/href="(\/[^"#?]*?)(index)?\.html([#?][^"]*)?"/g, (_, path, index, rest = "") =>
      `href="${path}${rest}"`
    );
  });

  return {
    dir: { input: ".", output: "_site", includes: "_includes", layouts: "_layouts" },
    markdownTemplateEngine: "liquid",
    htmlTemplateEngine: "liquid",
  };
}
