"use server";

import { revalidatePath } from "next/cache";
import { requireDepotWrite } from "@/lib/auth/access";
import { runAction } from "@/lib/errors";
import { idSchema, type RoadCreateInput, type RoadUpdateValues } from "@/lib/validations/schemas";
import * as routes from "@/services/route.service";

const refresh = () => revalidatePath("/", "layout");

export const createRoadAction = async (input: RoadCreateInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const road = await routes.createRoad(depot.id, input);
    refresh();
    return { id: road.id };
  });
};

export const updateRoadAction = async (id: string, input: RoadUpdateValues) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await routes.updateRoad(depot.id, idSchema.parse(id), input);
    refresh();
    return null;
  });
};

export const deleteRoadAction = async (id: string) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await routes.deleteRoad(depot.id, idSchema.parse(id));
    refresh();
    return null;
  });
};

/** Saves a node's position after it is dragged (layout only, no recalculation needed). */
export const updateNodePositionAction = async (id: string, position: { x: number; y: number }) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await routes.updateNodePosition(depot.id, idSchema.parse(id), position);
    return null;
  });
};
