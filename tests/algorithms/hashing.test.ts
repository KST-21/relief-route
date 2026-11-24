import { describe, expect, it } from "vitest";
import { DuplicateKeyError, HashTable, KeyNotFoundError, indexBy } from "@/algorithms/hashing";

interface Record {
  code: string;
  population: number;
}

describe("HashTable", () => {
  it("inserts and retrieves records by key", () => {
    const table = new HashTable<Record>();
    table.insert("A-01", { code: "A-01", population: 100 });
    expect(table.get("A-01")).toEqual({ code: "A-01", population: 100 });
    expect(table.size()).toBe(1);
  });

  it("returns undefined for missing keys and throws with getOrThrow", () => {
    const table = new HashTable<Record>();
    expect(table.get("missing")).toBeUndefined();
    expect(() => table.getOrThrow("missing")).toThrow(KeyNotFoundError);
  });

  it("reports existence with has()", () => {
    const table = new HashTable<Record>([["A-01", { code: "A-01", population: 1 }]]);
    expect(table.has("A-01")).toBe(true);
    expect(table.has("B-02")).toBe(false);
  });

  it("updates existing records", () => {
    const table = new HashTable<Record>([["A-01", { code: "A-01", population: 1 }]]);
    table.update("A-01", { code: "A-01", population: 999 });
    expect(table.get("A-01")?.population).toBe(999);
  });

  it("refuses to update a record that does not exist", () => {
    const table = new HashTable<Record>();
    expect(() => table.update("ghost", { code: "ghost", population: 1 })).toThrow(KeyNotFoundError);
  });

  it("deletes records", () => {
    const table = new HashTable<Record>([["A-01", { code: "A-01", population: 1 }]]);
    expect(table.delete("A-01")).toBe(true);
    expect(table.has("A-01")).toBe(false);
    expect(table.delete("A-01")).toBe(false);
    expect(table.size()).toBe(0);
  });

  it("rejects duplicate identifiers", () => {
    const table = new HashTable<Record>();
    table.insert("A-01", { code: "A-01", population: 1 });
    expect(() => table.insert("A-01", { code: "A-01", population: 2 })).toThrow(DuplicateKeyError);
    expect(table.get("A-01")?.population).toBe(1);
  });

  it("indexBy builds a table and rejects duplicates", () => {
    const table = indexBy(
      [
        { code: "A", population: 1 },
        { code: "B", population: 2 },
      ],
      (record) => record.code,
    );
    expect(table.keys()).toEqual(["A", "B"]);
    expect(() =>
      indexBy(
        [
          { code: "A", population: 1 },
          { code: "A", population: 2 },
        ],
        (record) => record.code,
      ),
    ).toThrow(DuplicateKeyError);
  });

  it("counts lookups", () => {
    const table = new HashTable<number>([["x", 1]]);
    table.get("x");
    table.has("y");
    expect(table.lookups).toBe(2);
  });
});
