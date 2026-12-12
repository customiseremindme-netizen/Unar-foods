import "server-only";
import { cache } from "react";
import { getReadyPool } from "@/lib/db/install";
import { logError } from "@/lib/monitoring";

/**
 * Guest orders placed before signing in (or before creating an account) are
 * linked to the account the first time the customer opens it — but only by
 * details the customer has PROVED they own: a confirmed email address or a
 * mobile number verified with a code. Orders already linked to another
 * account are never moved. Runs at most once per request.
 */
export const claimGuestOrders = cache(async (userId: string): Promise<number> => {
  try {
    const pool = await getReadyPool();
    const [result] = await pool.query(
      `UPDATE orders o
         JOIN auth_users u ON u.id = ?
          SET o.user_id = u.id
        WHERE o.user_id IS NULL
          AND (
            (u.email_confirmed_at IS NOT NULL AND o.email = u.email)
            OR (u.phone_verified_at IS NOT NULL AND u.phone IS NOT NULL AND o.phone = u.phone)
          )`,
      [userId],
    );
    return (result as { affectedRows?: number }).affectedRows ?? 0;
  } catch (error) {
    logError("orders.claim_guest", error, { userId });
    return 0;
  }
});
