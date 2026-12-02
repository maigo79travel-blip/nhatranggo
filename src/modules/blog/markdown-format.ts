import MarkdownIt from "markdown-it";
import { isPublicImageUrl } from "@/lib/content-attributes";

export const articleMarkdown = new MarkdownIt("commonmark", {
  html: false,
  breaks: true,
});
articleMarkdown.validateLink = isPublicImageUrl;

// The page title already supplies the document's first-level heading.
articleMarkdown.core.ruler.after("block", "article-headings", (state) => {
  for (const token of state.tokens) {
    if (token.tag === "h1") token.tag = "h2";
  }
});
const renderImage = articleMarkdown.renderer.rules.image!;
articleMarkdown.renderer.rules.image = (
  tokens,
  index,
  options,
  env,
  renderer,
) => {
  tokens[index].attrSet("loading", "lazy");
  return renderImage(tokens, index, options, env, renderer);
};
