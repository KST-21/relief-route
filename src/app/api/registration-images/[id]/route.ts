import { connection } from "next/server";
import { requireUser } from "@/lib/auth/access";
import { toSafeError } from "@/lib/errors";
import { idSchema } from "@/lib/validations/schemas";
import { getRegistrationImage } from "@/services/registration.service";

/**
 * GET /api/registration-images/:id — one shelter registration photo, for
 * admins, the reviewing depot's officer, or the chief who uploaded it.
 */
export const GET = async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  await connection();
  try {
    const { id } = await params;
    const user = await requireUser();
    const image = await getRegistrationImage(user, idSchema.parse(id));
    return new Response(new Uint8Array(image.data), {
      headers: {
        "Content-Type": image.contentType,
        // Private: only this signed-in browser may cache it.
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    const { error: message, status } = toSafeError(error);
    return Response.json({ error: message }, { status });
  }
};
