"use server";

import { revalidatePath } from "next/cache";
import { requireDepotWrite } from "@/lib/auth/access";
import { runAction } from "@/lib/errors";
import {
  idSchema,
  type ResourceCreateInput,
  type ResourceImportInput,
  type ResourceUpdateInput,
  type StockAdjustmentInput,
} from "@/lib/validations/schemas";
import * as inventory from "@/services/inventory.service";

const refresh = () => revalidatePath("/", "layout");

export const createResourceAction = async (input: ResourceCreateInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const resource = await inventory.createResource(depot.id, input);
    refresh();
    return { id: resource.id, code: resource.code };
  });
};

export const updateResourceAction = async (id: string, input: ResourceUpdateInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    await inventory.updateResource(depot.id, idSchema.parse(id), input);
    refresh();
    return null;
  });
};

export const adjustStockAction = async (id: string, input: StockAdjustmentInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const resource = await inventory.adjustStock(depot.id, idSchema.parse(id), input);
    refresh();
    return { availableQuantity: resource.availableQuantity };
  });
};

export const deleteResourceAction = async (id: string) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const resource = await inventory.deleteResource(depot.id, idSchema.parse(id));
    refresh();
    return { code: resource.code };
  });
};

export const importResourcesAction = async (input: ResourceImportInput) => {
  return runAction(async () => {
    const { depot } = await requireDepotWrite();
    const counts = await inventory.importResources(depot.id, input);
    refresh();
    return counts;
  });
};
