import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import { ask, askRepeatedly } from "@/lib/ask";
import { askAgainIfRefused } from "@/lib/second-try";

const checkPage = () => new Response("Checking your browser before accessing.", { status: 403, headers: { "content-type": "text/html" } });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Runs a request against a list of answers, the last one repeating. */
async function send(...answers: (() => Response)[]) {
  const fetch = vi.fn(async () => (answers.length > 1 ? answers.shift()! : answers[0]!)());
  const answer = askAgainIfRefused(fetch as typeof globalThis.fetch)("/checkout", { method: "POST", body: "order" });
  await vi.runAllTimersAsync();
  return { answer: await answer, calls: fetch.mock.calls };
}

describe("a request the CDN refuses", () => {
  it("is sent again, unchanged, until the shop answers", async () => {
    const { answer, calls } = await send(checkPage, checkPage, () => new Response("done"));
    expect(await answer.text()).toBe("done");
    expect(calls).toEqual(Array(3).fill(["/checkout", { method: "POST", body: "order" }]));
  });

  it("is given up after three more tries", async () => {
    const { answer, calls } = await send(checkPage);
    expect(answer.status).toBe(403);
    expect(calls).toHaveLength(4);
  });

  it("is never confused with the shop's own answers, so nothing happens twice", async () => {
    for (const own of [
      () => Response.json({ error: "Invalid origin" }, { status: 403 }),
      () => new Response("Forbidden", { status: 403 }),
      () => new Response("<h1>Not found</h1>", { status: 404, headers: { "content-type": "text/html" } }),
      () => new Response("Error", { status: 500, headers: { "content-type": "text/html" } }),
    ]) {
      expect((await send(own)).calls).toHaveLength(1);
    }
  });

  it("is not repeated when the connection drops, because the shop may have received it", async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(askAgainIfRefused(fetch)("/checkout", { method: "POST" })).rejects.toThrow("Failed to fetch");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("waiting for the shop's answer", () => {
  const dropped = async () => Promise.reject(new TypeError("Failed to fetch"));

  it("turns a lost connection into a message", async () => {
    expect(await ask(Promise.resolve({ ok: true, id: 7 }))).toEqual({ ok: true, id: 7 });
    expect(await ask(dropped())).toMatchObject({ ok: false, lost: true, message: expect.stringContaining("connection") });
  });

  it("lets the shop send the visitor to another page", async () => {
    await expect(ask((async () => redirect("/account"))())).rejects.toThrow("NEXT_REDIRECT");
  });

  it("asks a harmless question three times, then says there was no answer", async () => {
    const question = vi.fn(dropped);
    const answer = askRepeatedly(question);
    await vi.runAllTimersAsync();
    expect(await answer).toBeNull();
    expect(question).toHaveBeenCalledTimes(3);
    question.mockImplementationOnce(dropped).mockResolvedValueOnce("two items" as never);
    const second = askRepeatedly(question);
    await vi.runAllTimersAsync();
    expect(await second).toBe("two items");
  });
});
