import { handleApi } from "@/lib/api";
import { requireDepotRead } from "@/lib/auth/access";
import { listResources } from "@/services/inventory.service";

/** GET /api/resources — the depot's inventory with demand and shortfall (officer or admin). */
export const GET = () => {
  return handleApi(async () => {
    const { depot } = await requireDepotRead();
    return listResources(depot.id);
  });
};
