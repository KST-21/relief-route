"use server";

import { revalidatePath } from "next/cache";
import { runAction } from "@/lib/errors";
import { idSchema, type RoadCreateInput, type RoadUpdateValues } from "@/lib/validations/schemas";
import * as routes from "@/services/route.service";

const refresh = () => revalidatePath("/", "layout");

export const createRoadAction = async (input: RoadCreateInput) => {
  return runAction(async () => {
    const road = await routes.createRoad(input);
    refresh();
    return { id: road.id };
  });
};

export const updateRoadAction = async (id: string, input: RoadUpdateValues) => {
  return runAction(async () => {
    await routes.updateRoad(idSchema.parse(id), input);
    refresh();
    return null;
  });
};

export const deleteRoadAction = async (id: string) => {
  return runAction(async () => {
    await routes.deleteRoad(idSchema.parse(id));
    refresh();
    return null;
  });
};

/** Saves a node's position after it is dragged (layout only, no recalculation needed). */
export const updateNodePositionAction = async (id: string, position: { x: number; y: number }) => {
  return runAction(async () => {
    await routes.updateNodePosition(idSchema.parse(id), position);
    return null;
  });
};
