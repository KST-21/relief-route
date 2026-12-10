import { connection } from "next/server";
import { inventoryToCsv } from "@/lib/inventory-csv";
import { requireDepotRead } from "@/lib/auth/access";
import { toSafeError } from "@/lib/errors";
import { listResources } from "@/services/inventory.service";

/** GET /api/resources/export — the depot's current inventory as CSV (re-importable). */
export const GET = async () => {
  await connection();
  try {
    const { depot } = await requireDepotRead();
    const csv = inventoryToCsv(await listResources(depot.id));
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="reliefroute-inventory.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const { error: message, status } = toSafeError(error);
    return Response.json({ error: message }, { status });
  }
};
