// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReachabilityBadge, StatusBadge, UrgencyBadge } from "@/components/shared/badges";

afterEach(cleanup);

describe("status badges (never colour alone)", () => {
  it("UrgencyBadge shows a text label and optional priority value", () => {
    render(<UrgencyBadge urgency="CRITICAL" showPriority />);
    expect(screen.getByText("Critical")).toBeInTheDocument();
    expect(screen.getByText("· P4")).toBeInTheDocument();
  });

  it("StatusBadge labels each satisfaction status", () => {
    const { rerender } = render(<StatusBadge status="FULL" />);
    expect(screen.getByText("Fully satisfied")).toBeInTheDocument();
    rerender(<StatusBadge status="PARTIAL" />);
    expect(screen.getByText("Partially satisfied")).toBeInTheDocument();
    rerender(<StatusBadge status="UNSERVED" />);
    expect(screen.getByText("Unserved")).toBeInTheDocument();
  });

  it("ReachabilityBadge distinguishes reachable and unreachable shelters", () => {
    const { rerender } = render(<ReachabilityBadge reachable />);
    expect(screen.getByText("Reachable")).toBeInTheDocument();
    rerender(<ReachabilityBadge reachable={false} />);
    expect(screen.getByText("Unreachable")).toBeInTheDocument();
  });
});
