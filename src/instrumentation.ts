import { logError } from "@/lib/monitoring";

/**
 * Runs once when the server starts: opens the database, then gets missing photo sizes
 * ready in the background. Not waited for, so it can neither delay nor stop the site.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  void import("@/lib/startup").then(({ warmUp }) => warmUp()).catch((error) => logError("startup", error));
}
