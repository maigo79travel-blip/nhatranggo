import type { MouseEvent } from "react";

export function shouldOpenCard(event: MouseEvent) {
  if (event.defaultPrevented) return false;
  if (
    typeof window !== "undefined" &&
    window.getSelection()?.toString().trim()
  ) {
    return false;
  }
  const target = event.target as HTMLElement;
  const interactive = target.closest("a,input,select,textarea,label");
  if (interactive) {
    if (
      interactive.tagName === "A" &&
      interactive.getAttribute("href") === "#"
    ) {
      event.preventDefault();
      return true;
    }
    return false;
  }
  return true;
}
