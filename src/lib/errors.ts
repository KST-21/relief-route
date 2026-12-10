import { Prisma } from "@/generated/prisma/client";
import { ZodError } from "zod";

export type AppErrorCode = "NOT_FOUND" | "CONFLICT" | "VALIDATION" | "INVALID_STATE" | "UNAUTHORIZED" | "FORBIDDEN";

/**
 * An error whose message is safe to show to the user. Anything that is
 * not an AppError is reported as a generic failure, so database details
 * and stack traces never reach the client.
 */
export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) => new AppError("NOT_FOUND", `${what} was not found.`);

export const unauthorized = () => new AppError("UNAUTHORIZED", "Your session has expired. Sign in again.");

export const forbidden = (message = "You do not have permission to do that.") => new AppError("FORBIDDEN", message);

export type ActionResult<T = void> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const GENERIC_ERROR = "Something went wrong. Please try again.";

/** Converts any thrown value into a user-safe error payload. */
export const toSafeError = (error: unknown): { error: string; fieldErrors?: Record<string, string>; status: number } => {
  if (error instanceof AppError) {
    const status = {
      NOT_FOUND: 404,
      CONFLICT: 409,
      VALIDATION: 400,
      INVALID_STATE: 422,
      UNAUTHORIZED: 401,
      FORBIDDEN: 403,
    }[error.code];
    return { error: error.message, fieldErrors: error.fieldErrors, status };
  }
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "_";
      fieldErrors[key] ??= issue.message;
    }
    return { error: error.issues[0]?.message ?? "Invalid input.", fieldErrors, status: 400 };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return { error: "A record with the same unique ID already exists.", status: 409 };
    if (error.code === "P2025") return { error: "The record no longer exists.", status: 404 };
    if (error.code === "P2003") return { error: "The operation references a record that does not exist.", status: 409 };
  }
  console.error("[ReliefRoute] Unexpected error:", error);
  return { error: GENERIC_ERROR, status: 500 };
};

/** Wraps a server action body, returning a serialisable ActionResult. */
export const runAction = async <T>(body: () => Promise<T>, message?: string): Promise<ActionResult<T>> => {
  try {
    const data = await body();
    return { ok: true, data, message };
  } catch (error) {
    const { error: safeMessage, fieldErrors } = toSafeError(error);
    return { ok: false, error: safeMessage, fieldErrors };
  }
};
