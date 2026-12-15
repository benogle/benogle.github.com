// Syntax highlighting for the old `{% highlight lang %}` blocks.
//
// Tokenizes with Prism, but emits Pygments/Rouge-style short class names
// (`k`, `s2`, `nt`, ...) so the existing css/code.css theme keeps working.
import Prism from "prismjs";
import loadLanguages from "prismjs/components/index.js";

loadLanguages(["markup", "markup-templating", "css", "javascript", "bash", "php", "python"]);

// Rouge colors CSS numbers and hex colors (`5px`, `#ddd`); Prism doesn't.
Prism.languages.insertBefore("css", "function", {
  number: /#[\da-f]{3,8}\b|(?<![\w-])-?\d*\.?\d+(?:px|em|rem|%|pt|s)?\b/i,
});
// Languages used in old posts that Prism doesn't know about.
const LANGUAGE_ALIASES = { html: "markup", mako: "markup", shell: "bash", sh: "bash" };

// Prism token type -> Pygments short class.
const CLASS_MAP = {
  keyword: "k",
  important: "k",
  atrule: "k",
  rule: "k",
  boolean: "kc",
  constant: "no",
  number: "m",
  string: "s2",
  char: "s1",
  url: "s",
  "attr-value": "s",
  regex: "sr",
  function: "nf",
  "function-name": "nf",
  "class-name": "nc",
  selector: "nc",
  builtin: "nb",
  property: "nl",
  variable: "nv",
  tag: "nt",
  "attr-name": "na",
  entity: "ni",
  namespace: "nn",
  operator: "o",
  punctuation: "p",
  prolog: "cp",
  doctype: "cp",
  cdata: "cp",
  shebang: "cp",
};

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function classFor(type, aliases, content) {
  if (type === "comment") {
    return content.startsWith("/*") || content.startsWith("&lt;!--") ? "cm" : "c1";
  }
  if (type === "string" && content.startsWith("'")) return "s1";
  return CLASS_MAP[type] || aliases.map((a) => CLASS_MAP[a]).find(Boolean);
}

// Swap Prism's "token keyword" classes for the Pygments ones. Tokens with no
// Pygments equivalent become an unstyled <span>.
// Rouge leaves the punctuation of HTML tags (`<`, `=`, `"`) unstyled.
const PLAIN_PUNCTUATION = new Set(["markup", "html", "php"]);

Prism.hooks.add("wrap", (env) => {
  if (env.type === "punctuation" && PLAIN_PUNCTUATION.has(env.language)) {
    env.classes = [];
    return;
  }
  // Prism nests a tag's name inside the whole tag; only the name gets `nt`.
  if (env.type === "tag" && env.content.includes('class="nt"')) {
    env.classes = [];
    return;
  }
  const cls = classFor(env.type, [].concat(env.token?.alias || []), env.content);
  env.classes = cls ? [cls] : [];
});

export function highlight(code, lang) {
  const name = (lang || "").trim();
  const prismName = LANGUAGE_ALIASES[name] || name;
  const grammar = Prism.languages[prismName];
  const body = grammar ? Prism.highlight(code, grammar, prismName) : escapeHtml(code);
  const langAttrs = name ? ` class="language-${name}" data-lang="${name}"` : "";
  return `<figure class="highlight"><pre><code${langAttrs}>${body}</code></pre></figure>\n`;
}
