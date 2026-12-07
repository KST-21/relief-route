"use server";

import { revalidatePath } from "next/cache";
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
    const resource = await inventory.createResource(input);
    refresh();
    return { id: resource.id, code: resource.code };
  });
};

export const updateResourceAction = async (id: string, input: ResourceUpdateInput) => {
  return runAction(async () => {
    await inventory.updateResource(idSchema.parse(id), input);
    refresh();
    return null;
  });
};

export const adjustStockAction = async (id: string, input: StockAdjustmentInput) => {
  return runAction(async () => {
    const resource = await inventory.adjustStock(idSchema.parse(id), input);
    refresh();
    return { availableQuantity: resource.availableQuantity };
  });
};

export const deleteResourceAction = async (id: string) => {
  return runAction(async () => {
    const resource = await inventory.deleteResource(idSchema.parse(id));
    refresh();
    return { code: resource.code };
  });
};

export const importResourcesAction = async (input: ResourceImportInput) => {
  return runAction(async () => {
    const counts = await inventory.importResources(input);
    refresh();
    return counts;
  });
};
