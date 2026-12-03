import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { getDbConfig, isBuildPhase } from "@/lib/db/pool";
import { logError } from "@/lib/monitoring";

/** Tag on every cached storefront read (products, content, settings). */
export const STOREFRONT_TAG = "storefront";

/**
 * Caches a public storefront read on the server for up to a minute, so pages
 * open fast instead of asking the database on every visit. Saving anything
 * in the dashboard clears it at once (revalidateStorefront).
 *
 * `load` must THROW on a database error: a failure is never cached, the
 * caller gets `fallback` and the next visit tries the database again.
 */
export function storefrontCache<A extends unknown[], R>(name: string, load: (...args: A) => Promise<R>, fallback: R) {
  const cached = unstable_cache(load, ["unar-storefront", name], { tags: [STOREFRONT_TAG], revalidate: 60 });
  return async (...args: A): Promise<R> => {
    // While building (no database) and before the database is set up, nothing is cached.
    if (isBuildPhase() || !getDbConfig()) return load(...args).catch(() => fallback);
    try {
      return await cached(...args);
    } catch (error) {
      logError(`storefront.${name}`, error);
      return fallback;
    }
  };
}

/**
 * Call after any change customers should see (products, stock, content,
 * settings, orders that change stock): the next visit gets fresh data.
 */
export function revalidateStorefront() {
  try {
    revalidateTag(STOREFRONT_TAG, { expire: 0 });
    revalidatePath("/", "layout");
  } catch {
    // Outside a request (e.g. unit tests) there is nothing to revalidate.
  }
}
