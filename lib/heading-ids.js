// Adds kramdown-style ids to headings ("Contact me" -> id="contact-me") so
// existing #anchors into the old pages keep working.
export function headingIds(md) {
  md.core.ruler.push("heading_ids", (state) => {
    const seen = new Map();
    state.tokens.forEach((token, i) => {
      if (token.type !== "heading_open" || token.attrGet("id")) return;
      const text = state.tokens[i + 1].children
        .filter((t) => t.type === "text" || t.type === "code_inline")
        .map((t) => t.content)
        .join("");
      let id = text
        .toLowerCase()
        .replace(/[^a-z0-9 -]/g, "")
        .replace(/^[^a-z]+/, "")
        .replace(/ /g, "-") || "section";
      const count = seen.get(id) || 0;
      seen.set(id, count + 1);
      if (count) id = `${id}-${count}`;
      token.attrSet("id", id);
    });
  });
}
