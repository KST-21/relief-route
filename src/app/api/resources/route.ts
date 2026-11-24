import { handleApi } from "@/lib/api";
import { listResources } from "@/services/inventory.service";

/** GET /api/resources — depot inventory with demand and shortfall. */
export function GET() {
  return handleApi(() => listResources());
}
