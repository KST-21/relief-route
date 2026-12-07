import { handleApi } from "@/lib/api";
import { getRoadNetwork } from "@/services/route.service";

/** GET /api/routes — road network and current Dijkstra shortest routes. */
export const GET = () => {
  return handleApi(async () => {
    const network = await getRoadNetwork();
    return { nodes: network.nodes, roads: network.roads, analysis: network.analysis };
  });
};
