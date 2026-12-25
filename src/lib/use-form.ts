"use client";

import { useActionState } from "react";
import { ask, type NoAnswer } from "@/lib/ask";

type FormState<T> = {
  answer: Awaited<T> | NoAnswer | null;
  typed: { [field: string]: string | undefined };
};

/**
 * Sends a form to the shop and keeps what was typed. React empties a form after every answer,
 * so each field also needs `defaultValue={typed.<its name>}` (and a <Select> the same as its `key`).
 */
export function useForm<T>(send: (data: FormData) => Promise<T>) {
  const [{ answer, typed }, action, pending] = useActionState<FormState<T>, FormData>(
    async (_, data) => ({
      answer: await ask(send(data)),
      typed: Object.fromEntries([...data].filter((field): field is [string, string] => typeof field[1] === "string")),
    }),
    { answer: null, typed: {} },
  );
  return { answer, typed, action, pending };
}
