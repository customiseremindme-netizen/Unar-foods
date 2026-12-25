/*
 * Asking again for files and requests that were refused on the way.
 *
 * Now and then Hostinger's CDN answers with its own "Checking your browser" page (403)
 * instead of the file, and phones lose their signal. One missing script would leave the
 * page broken and one missing photo would stay blank, so the browser asks again.
 */

/** Loads the page again, at most once a minute so it can't go round in circles. False if it didn't. */
export function reloadOnce(): boolean {
  try {
    const key = "unar:reloaded";
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(key)) < 60_000) return false;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return false; // Storage is switched off, so there is no way to tell how often this happened.
  }
  location.reload();
  return true;
}

/**
 * Asks again for the site's own scripts, styles and photos after 0.4, 1.5 and 4 seconds.
 * It is copied into the page as text (see SECOND_TRY), so it can't use anything outside itself.
 */
function watchFiles(startOver: () => boolean) {
  const pauses = [400, 1500, 4000];
  const tries = new WeakMap<Element, number>();
  const waiting = new WeakSet<Element>();
  const missing = new Set<HTMLImageElement>();
  const load = (photo: HTMLImageElement) => photo.setAttribute("src", photo.getAttribute("src") ?? "");

  const askAgain = (file: EventTarget | null, failure?: Event) => {
    const isPhoto = file instanceof HTMLImageElement;
    const isScript = file instanceof HTMLScriptElement;
    if (!isPhoto && !isScript && !(file instanceof HTMLLinkElement && file.rel === "stylesheet")) return;
    const address = isPhoto ? file.currentSrc || file.src : isScript ? file.src : file.href;
    if (!address.startsWith(`${location.origin}/`)) return;

    const before = tries.get(file) ?? 0;
    if (before === pauses.length) {
      if (isPhoto) missing.add(file);
      // No code is waiting for this file, so nothing on the page can deal with it.
      else if (!file.onerror) startOver();
      return;
    }
    // Code that waits for a script should only hear about it if the last try fails too.
    if (isScript) failure?.stopImmediatePropagation();
    if (waiting.has(file)) return;
    waiting.add(file);
    setTimeout(() => {
      waiting.delete(file);
      tries.set(file, before + 1);
      if (isPhoto) return load(file);
      // A script or style that failed never loads again, so a fresh copy takes its place.
      const copy = document.createElement(isScript ? "script" : "link");
      for (const { name, value } of file.attributes) copy.setAttribute(name, value);
      copy.nonce = file.nonce;
      copy.onload = file.onload;
      copy.onerror = file.onerror;
      tries.set(copy, before + 1);
      file.replaceWith(copy);
    }, pauses[before]);
  };
  window.addEventListener("error", (event) => askAgain(event.target, event), true);

  /** True when nothing but refusals came back for an address. */
  const refused = (address: string, askedBy?: string) => {
    const requests = performance.getEntriesByName(address) as PerformanceResourceTiming[];
    return requests.length > 0 && requests.every((r) => r.responseStatus >= 400) && (!askedBy || requests.some((r) => r.initiatorType === askedBy));
  };
  // Files can fail before this script gets its turn, so it looks for them now and once everything has arrived.
  const lookForMissing = () => {
    const loaded = document.readyState === "complete";
    for (const photo of document.images) if (photo.complete && !photo.naturalWidth) askAgain(photo);
    for (const style of document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]")) {
      if (refused(style.href) || (loaded && !style.sheet?.cssRules.length)) askAgain(style);
    }
    // A script must not run twice: if only its preload was refused, it can still be on its way until the page has loaded.
    for (const script of document.scripts) if (refused(script.src, loaded ? undefined : "script")) askAgain(script);
  };
  lookForMissing();
  window.addEventListener("load", lookForMissing);

  // Back in signal: fetch the photos that are still missing.
  window.addEventListener("online", () => {
    for (const photo of missing) {
      tries.delete(photo);
      load(photo);
    }
    missing.clear();
  });
}

/** The script for the top of every page (see app/layout.tsx). */
export const SECOND_TRY = `(${watchFiles})(${reloadOnce})`;

/** True when the page broke because one of its scripts never arrived. */
export function isMissingScript(error: unknown): boolean {
  return error instanceof Error && error.name === "ChunkLoadError";
}

/**
 * A `fetch` that asks again when the CDN shows its check page instead of passing the request on.
 * The shop never received such a request, so nothing can happen twice.
 */
export function askAgainIfRefused(ask: typeof fetch): typeof fetch {
  const refused = (answer: Response) => answer.status === 403 && (answer.headers.get("content-type") ?? "").startsWith("text/html");
  return async (input, init) => {
    for (const pause of [400, 1500, 4000]) {
      const answer = await ask(input instanceof Request ? input.clone() : input, init);
      if (!refused(answer)) return answer;
      await new Promise((done) => setTimeout(done, pause));
    }
    return ask(input, init);
  };
}
