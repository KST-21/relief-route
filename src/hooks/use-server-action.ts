"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/errors";

/**
 * Runs a server action inside a transition and reports the outcome with a
 * toast. Returns the result so callers can map field errors onto a form.
 */
export const useServerAction = () => {
  const [pending, startTransition] = useTransition();

  const run = <T>(
    action: () => Promise<ActionResult<T>>,
    options: { success?: string; onSuccess?: (data: T) => void; onError?: (result: Extract<ActionResult<T>, { ok: false }>) => void } = {},
  ) => {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          if (options.success ?? result.message) toast.success(options.success ?? result.message);
          options.onSuccess?.(result.data);
        } else {
          toast.error(result.error);
          options.onError?.(result);
        }
      } catch {
        toast.error("The request could not be completed. Check your connection and try again.");
      }
    });
  };

  return { pending, run };
};
