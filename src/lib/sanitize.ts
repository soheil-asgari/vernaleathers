import sanitizeHtmlLib from "sanitize-html";

/** Sanitize rich-text HTML for safe storage/rendering (product descriptions). */
export function sanitizeHtml(dirty: string): string {
  return sanitizeHtmlLib(dirty, {
    allowedTags: [
      "p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li",
      "h2", "h3", "h4", "blockquote", "a", "span", "div",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      span: ["dir"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtmlLib.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }),
    },
  });
}
