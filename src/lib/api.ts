import { connection, NextResponse } from "next/server";
import { toSafeError } from "@/lib/errors";

/** Runs a route-handler body and converts failures into safe JSON errors. */
export async function handleApi<T>(body: () => Promise<T>, successStatus = 200) {
  // Outside the try: during build this intentionally aborts prerendering.
  await connection();
  try {
    return NextResponse.json({ data: await body() }, { status: successStatus });
  } catch (error) {
    const { error: message, fieldErrors, status } = toSafeError(error);
    return NextResponse.json({ error: message, fieldErrors }, { status });
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
