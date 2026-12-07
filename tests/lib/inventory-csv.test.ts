import { describe, expect, it } from "vitest";
import {
  INVENTORY_CSV_TEMPLATE,
  inventoryToCsv,
  parseInventoryCsv,
  previewInventoryImport,
  type InventoryCsvResource,
} from "@/lib/inventory-csv";
import { parseCsv, toCsv } from "@/lib/utils/csv";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, embedded commas and newlines, CRLF and BOM", () => {
    const text = '﻿a,b,c\r\n"x, y","say ""hi""","line\nbreak"\r\n\r\n1,,3';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["x, y", 'say "hi"', "line\nbreak"],
      ["1", "", "3"],
    ]);
  });

  it("rejects an unclosed quote", () => {
    expect(() => parseCsv('a,"b\n1,2')).toThrow(/unclosed quote/);
  });

  it("round-trips through toCsv", () => {
    const rows = [["code", "description"], ["W", 'He said "ok", then left'], ["F", " padded "]];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

const existing: InventoryCsvResource[] = [
  { code: "WATER", name: "Drinking water", unit: "litres", availableQuantity: 100, description: null },
  { code: "FOOD", name: "Food packs", unit: "packs", availableQuantity: 150, description: "Dry" },
];

const preview = (text: string, mode: "SET" | "ADD" = "SET") =>
  previewInventoryImport(parseInventoryCsv(text), existing, mode);

describe("inventory CSV import preview", () => {
  it("creates new codes, updates changed ones and skips unchanged rows", () => {
    const rows = preview(
      "code,name,unit,quantity,description\nwater,,,250,\nFOOD,Food packs,packs,150,Dry\nBLANKETS,Blankets,pieces,30,",
    );
    expect(rows.map((row) => [row.code, row.action, row.stockBefore, row.stockAfter])).toEqual([
      ["WATER", "UPDATE", 100, 250],
      ["FOOD", "UNCHANGED", 150, 150],
      ["BLANKETS", "CREATE", null, 30],
    ]);
    // Blank cells keep current values instead of clearing them.
    expect(rows[0].input).toMatchObject({ code: "WATER", name: undefined, unit: undefined, quantity: 250 });
  });

  it("adds to current stock in ADD mode and leaves stock alone when quantity is blank", () => {
    const rows = preview("code,quantity,name\nWATER,25,\nFOOD,,Food rations", "ADD");
    expect(rows.map((row) => [row.action, row.stockAfter])).toEqual([
      ["UPDATE", 125],
      ["UPDATE", 150],
    ]);
  });

  it("accepts header aliases and thousands separators", () => {
    const [row] = preview('Resource ID,Stock\nWATER,"1,200"');
    expect(row).toMatchObject({ code: "WATER", action: "UPDATE", stockAfter: 1200 });
  });

  it("reports row errors", () => {
    const rows = preview("code,name,unit,quantity\nNEW,,,5\nWATER,,,-3\nWATER,,,1\n9BAD,Bad,x,1\nFOOD,,,lots");
    expect(rows.every((row) => row.action === "ERROR")).toBe(true);
    expect(rows[0].errors).toContain("New resources need a name and a unit");
    expect(rows[1].errors.join()).toMatch(/not a whole number/);
    expect(rows[2].errors.join()).toMatch(/more than once/);
    expect(rows[3].errors.join()).toMatch(/Start with a letter/);
    expect(rows[4].errors.join()).toMatch(/not a whole number/);
  });

  it("requires a code column", () => {
    expect(() => parseInventoryCsv("name,unit\nWater,l")).toThrow(/"code" column/);
  });

  it("exports a file that re-imports with no changes", () => {
    const rows = preview(inventoryToCsv(existing));
    expect(rows.map((row) => row.action)).toEqual(["UNCHANGED", "UNCHANGED"]);
    expect(parseInventoryCsv(INVENTORY_CSV_TEMPLATE)).toHaveLength(2);
  });
});
