/**
 * Inventory CSV format, shared by the import dialog (preview) and the
 * export route.
 *
 *   code,name,unit,quantity,description
 *   WATER,Drinking water,litres,1200,Bottled
 *
 * `code` identifies the resource. Rows with a new code create a resource
 * (name and unit required). Rows with an existing code update it: blank
 * name, unit or description keep the current value, and a blank quantity
 * leaves stock unchanged.
 */
import { toCsv, parseCsv } from "@/lib/utils/csv";
import {
  resourceImportRowSchema,
  type ResourceImportMode,
  type ResourceImportRow,
} from "@/lib/validations/schemas";

export const INVENTORY_CSV_COLUMNS = ["code", "name", "unit", "quantity", "description"] as const;
type Column = (typeof INVENTORY_CSV_COLUMNS)[number];

const HEADER_ALIASES: Record<string, Column> = {
  code: "code",
  id: "code",
  "resource id": "code",
  resource_id: "code",
  name: "name",
  unit: "unit",
  quantity: "quantity",
  qty: "quantity",
  stock: "quantity",
  available: "quantity",
  "available quantity": "quantity",
  description: "description",
};

export interface InventoryCsvResource {
  code: string;
  name: string;
  unit: string;
  availableQuantity: number;
  description: string | null;
}

export const inventoryToCsv = (resources: readonly InventoryCsvResource[]) =>
  toCsv([
    INVENTORY_CSV_COLUMNS,
    ...resources.map((resource) => [
      resource.code,
      resource.name,
      resource.unit,
      resource.availableQuantity,
      resource.description ?? "",
    ]),
  ]);

export const INVENTORY_CSV_TEMPLATE = toCsv([
  INVENTORY_CSV_COLUMNS,
  ["WATER", "Drinking water", "litres", 1200, "Bottled, 1.5 L"],
  ["BLANKETS", "Thermal blankets", "pieces", 300, ""],
]);

export interface ParsedCsvRow {
  /** 1-based line number in the file (the header is line 1). */
  line: number;
  values: Partial<Record<Column, string>>;
}

/** Reads the header and rows. Throws an Error with a readable message. */
export const parseInventoryCsv = (text: string): ParsedCsvRow[] => {
  const [header, ...body] = parseCsv(text);
  if (!header) throw new Error("The file is empty.");
  const columns = header.map((cell) => HEADER_ALIASES[cell.trim().toLowerCase()] ?? null);
  if (!columns.includes("code")) {
    throw new Error(`The first row must be a header with a "code" column (${INVENTORY_CSV_COLUMNS.join(", ")}).`);
  }
  return body.map((cells, index) => {
    const values: ParsedCsvRow["values"] = {};
    columns.forEach((column, i) => {
      if (column && cells[i] !== undefined) values[column] = cells[i].trim();
    });
    return { line: index + 2, values };
  });
};

export type ImportAction = "CREATE" | "UPDATE" | "UNCHANGED" | "ERROR";

export interface ImportPreviewRow {
  line: number;
  code: string;
  action: ImportAction;
  errors: string[];
  name: string;
  unit: string;
  stockBefore: number | null;
  stockAfter: number | null;
  /** Normalised row to send to the server (absent when the row has errors). */
  input?: ResourceImportRow;
}

const parseQuantity = (raw: string | undefined): number | undefined | null => {
  if (raw === undefined || raw === "") return undefined;
  const cleaned = raw.replace(/[\s,_]/g, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
};

/** Validates each row and works out what importing it would do. */
export const previewInventoryImport = (
  rows: readonly ParsedCsvRow[],
  existing: readonly InventoryCsvResource[],
  mode: ResourceImportMode,
): ImportPreviewRow[] => {
  const byCode = new Map(existing.map((resource) => [resource.code, resource]));
  const seen = new Set<string>();

  return rows.map(({ line, values }) => {
    const errors: string[] = [];
    const quantity = parseQuantity(values.quantity);
    if (quantity === null) errors.push(`Quantity "${values.quantity}" is not a whole number`);

    const parsed = resourceImportRowSchema.safeParse({
      code: values.code ?? "",
      name: values.name,
      unit: values.unit,
      description: values.description,
      quantity: quantity ?? undefined,
    });
    if (!parsed.success) errors.push(...parsed.error.issues.map((issue) => issue.message));

    const code = parsed.success ? parsed.data.code : (values.code ?? "").trim().toUpperCase();
    if (code && seen.has(code)) errors.push(`Resource ID ${code} appears more than once`);
    if (code) seen.add(code);

    const current = byCode.get(code);
    const data = parsed.success ? parsed.data : null;
    if (!current && data && (!data.name || !data.unit)) errors.push("New resources need a name and a unit");

    const name = data?.name ?? current?.name ?? values.name ?? "";
    const unit = data?.unit ?? current?.unit ?? values.unit ?? "";
    const stockBefore = current?.availableQuantity ?? null;

    if (errors.length > 0 || !data) {
      return { line, code, action: "ERROR", errors, name, unit, stockBefore, stockAfter: null };
    }

    const stockAfter =
      data.quantity === undefined
        ? (stockBefore ?? 0)
        : mode === "ADD"
          ? (stockBefore ?? 0) + data.quantity
          : data.quantity;

    const action: ImportAction = !current
      ? "CREATE"
      : stockAfter !== stockBefore ||
          (data.name !== undefined && data.name !== current.name) ||
          (data.unit !== undefined && data.unit !== current.unit) ||
          (data.description !== undefined && data.description !== (current.description ?? undefined))
        ? "UPDATE"
        : "UNCHANGED";

    return {
      line,
      code,
      action,
      errors,
      name,
      unit,
      stockBefore,
      stockAfter,
      input: { code, name: data.name, unit: data.unit, description: data.description, quantity: data.quantity },
    };
  });
};
