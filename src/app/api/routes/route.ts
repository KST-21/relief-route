import { handleApi } from "@/lib/api";
import { requireOfficerDepot } from "@/lib/auth/access";
import { getRoadNetwork } from "@/services/route.service";

/** GET /api/routes — the depot's road network and current Dijkstra shortest routes. */
export const GET = () => {
  return handleApi(async () => {
    const { depot } = await requireOfficerDepot();
    const network = await getRoadNetwork(depot.id);
    return { nodes: network.nodes, roads: network.roads, analysis: network.analysis };
  });
};
