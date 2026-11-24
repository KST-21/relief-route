// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { compareStrategies } from "@/algorithms/allocation";
import { ComparisonTable } from "@/components/reports/comparison-table";
import { TradeOffs } from "@/components/reports/trade-offs";
import { ProcessingOrder } from "@/components/simulation/processing-order";
import { demoAllocationInput } from "../fixtures/demo-input";

afterEach(cleanup);

// Real algorithm output for the demo scenario (no hand-written fixtures).
const { registrationOrder, urgencyFirst } = compareStrategies(demoAllocationInput());

const cellsOf = (label: string) =>
  within(screen.getByRole("row", { name: new RegExp(`^${label}`) }))
    .getAllByRole("cell")
    .map((cell) => cell.textContent);

describe("ComparisonTable", () => {
  it("shows calculated metrics for both strategies with a difference column", () => {
    render(<ComparisonTable results={[registrationOrder, urgencyFirst]} />);
    expect(screen.getByRole("columnheader", { name: "Registration Order" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Urgency First" })).toBeInTheDocument();
    expect(cellsOf("Total allocated")).toEqual(["Total allocated", "300", "300", "0"]);
    expect(cellsOf("Critical demand covered")).toEqual(["Critical demand covered", "70.6%", "100.0%", "+29.4 pp"]);
  });

  it("omits the difference column for a single strategy", () => {
    render(<ComparisonTable results={[urgencyFirst]} />);
    expect(screen.queryByText(/Difference/)).not.toBeInTheDocument();
  });
});

describe("TradeOffs", () => {
  it("derives observations from the run data", () => {
    render(<TradeOffs registration={registrationOrder} urgency={urgencyFirst} />);
    expect(screen.getByText(/Both strategies allocated the same total \(300 units\)/)).toBeInTheDocument();
    expect(
      screen.getByText("Critical shelters received 100.0% of their demand under Urgency First and 70.6% under Registration Order."),
    ).toBeInTheDocument();
  });
});

describe("ProcessingOrder", () => {
  it("renders shelters in the given order", () => {
    render(
      <ProcessingOrder
        items={urgencyFirst.shelters.map((s) => ({ code: s.shelterCode, urgency: s.urgency, registrationOrder: s.registrationOrder }))}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Processing order" })).getAllByRole("listitem");
    expect(items.map((item) => item.textContent?.match(/[A-D]-0\d/)?.[0])).toEqual(["A-01", "B-02", "C-03", "D-04"]);
  });
});
