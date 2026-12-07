import { handleApi, readJson } from "@/lib/api";
import type { RunMode } from "@/types/domain";
import { listRuns, runSimulation } from "@/services/simulation.service";

/** GET /api/simulations?page=1&pageSize=20 — paginated run history. */
export const GET = (request: Request) => {
  const { searchParams } = new URL(request.url);
  return handleApi(() =>
    listRuns({
      page: Number(searchParams.get("page")) || 1,
      pageSize: Number(searchParams.get("pageSize")) || 20,
    }),
  );
};

/** POST /api/simulations { mode } — execute and persist a simulation run. */
export const POST = async (request: Request) => {
  const body = (await readJson(request)) as { mode?: RunMode };
  return handleApi(async () => {
    const run = await runSimulation({ mode: body.mode as RunMode });
    return { id: run.id, runNumber: run.runNumber };
  }, 201);
};
