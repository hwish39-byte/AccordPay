import type { MouseEvent } from "react";
import { resolveRoute } from "./routes.ts";
// Preserve the in-memory wallet session when following public-page links.
// Native external links, downloads, modifier clicks and same-page fragments keep their behavior.
export function followInternalLink(
  event: MouseEvent,
  navigate: (path: string) => void,
) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const anchor = (event.target as Element).closest("a");
  if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
  const url = new URL(anchor.href, location.href);
  if (
    url.origin !== location.origin ||
    resolveRoute(url.pathname).kind === "missing"
  )
    return;
  if (url.pathname === location.pathname && url.search === location.search)
    return;
  event.preventDefault();
  navigate(url.pathname + url.search + url.hash);
}
