import { PAGE_CHANGE, type PageChange } from "@/lib/page-change";
import { askAgainIfRefused } from "@/lib/second-try";

// Covers everything the site asks for: pages, the cart, forms, orders and the dashboard.
window.fetch = askAgainIfRefused(window.fetch);

/** Called by the router the moment a visitor taps a link, or goes back or forward. */
export function onRouterTransitionStart(url: string) {
  const { pathname, search } = new URL(url, location.href);
  window.dispatchEvent(new CustomEvent<PageChange>(PAGE_CHANGE, { detail: { pathname, search } }));
}
