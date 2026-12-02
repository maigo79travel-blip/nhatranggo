import { articleMarkdown } from "./markdown-format";

export function Markdown({ value }: { value: string }) {
  // The renderer escapes source HTML and only emits links accepted by validateLink.
  return (
    <div
      className="article-prose"
      dangerouslySetInnerHTML={{ __html: articleMarkdown.render(value) }}
    />
  );
}
