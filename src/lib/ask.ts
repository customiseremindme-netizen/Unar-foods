import { unstable_rethrow } from "next/navigation";

/** What a form gets when no answer came back from the shop. */
export type NoAnswer = { ok: false; lost: true; message: string; errors?: undefined };

/**
 * Waits for the shop's answer to something the visitor sent. If the connection drops, they get a
 * message where they are, instead of an error page that loses what they typed.
 */
export async function ask<T>(answer: Promise<T>): Promise<T | NoAnswer> {
  try {
    return await answer;
  } catch (error) {
    unstable_rethrow(error); // Not a failure: the shop is sending the visitor to another page.
    return { ok: false, lost: true, message: "We couldn't reach the shop. Please check your connection and try again." };
  }
}

/** For questions that change nothing, like "what is in my cart?": asks up to three times. Null if no answer came. */
export async function askRepeatedly<T>(question: () => Promise<T>): Promise<T | null> {
  for (const pause of [1000, 3000, 0]) {
    try {
      return await question();
    } catch (error) {
      unstable_rethrow(error);
      if (pause) await new Promise((done) => setTimeout(done, pause));
    }
  }
  return null;
}
