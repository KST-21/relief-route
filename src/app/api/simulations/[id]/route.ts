import { handleApi } from "@/lib/api";
import { requireOfficerDepot } from "@/lib/auth/access";
import { getRunReport } from "@/services/simulation.service";

/** GET /api/simulations/:id — full stored report (snapshot, results, routes). */
export const GET = async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return handleApi(async () => {
    const { depot } = await requireOfficerDepot();
    return getRunReport(depot.id, id);
  });
};
