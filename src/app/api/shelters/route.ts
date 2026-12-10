import { handleApi, readJson } from "@/lib/api";
import { requireDepotWrite, requireOfficerDepot } from "@/lib/auth/access";
import type { ShelterFormInput } from "@/lib/validations/schemas";
import { createShelter, listShelters } from "@/services/shelter.service";

/** GET /api/shelters — the depot's shelters with their requests, in registration order. */
export const GET = () => {
  return handleApi(async () => {
    const { depot } = await requireOfficerDepot();
    return listShelters(depot.id);
  });
};

/** POST /api/shelters — register a shelter at the officer's depot (validated by the service). */
export const POST = async (request: Request) => {
  const body = await readJson(request);
  return handleApi(async () => {
    const { depot } = await requireDepotWrite();
    return createShelter(depot.id, body as ShelterFormInput);
  }, 201);
};
