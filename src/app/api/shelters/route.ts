import { handleApi, readJson } from "@/lib/api";
import type { ShelterFormInput } from "@/lib/validations/schemas";
import { createShelter, listShelters } from "@/services/shelter.service";

/** GET /api/shelters — all shelters with their requests, in registration order. */
export const GET = () => {
  return handleApi(() => listShelters());
};

/** POST /api/shelters — register a shelter (validated by the service). */
export const POST = async (request: Request) => {
  const body = await readJson(request);
  return handleApi(() => createShelter(body as ShelterFormInput), 201);
};
