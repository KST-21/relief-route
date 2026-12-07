"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownWideNarrow, GitCompareArrows, ListOrdered, Loader2, Play } from "lucide-react";
import { runSimulationAction } from "@/actions/simulation.actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useServerAction } from "@/hooks/use-server-action";
import type { RunMode } from "@/types/domain";

const OPTIONS: { mode: RunMode; title: string; description: string; icon: typeof Play }[] = [
  {
    mode: "COMPARISON",
    title: "Compare strategies",
    description: "Run both strategies on two identical, independent snapshots and compare the outcomes.",
    icon: GitCompareArrows,
  },
  {
    mode: "REGISTRATION_ORDER",
    title: "Registration Order",
    description: "FIFO queue: serve shelters in the order they registered.",
    icon: ListOrdered,
  },
  {
    mode: "URGENCY_FIRST",
    title: "Urgency First",
    description: "Merge sort by urgency (ties keep registration order), then serve in that order.",
    icon: ArrowDownWideNarrow,
  },
];

export const RunSimulationPanel = ({ disabledReason }: { disabledReason: string | null }) => {
  const [mode, setMode] = useState<RunMode>("COMPARISON");
  const { pending, run } = useServerAction();
  const router = useRouter();

  return (
    <div className="space-y-4">
      <RadioGroup
        value={mode}
        onValueChange={(value) => setMode(value as RunMode)}
        className="grid gap-3 md:grid-cols-3"
        aria-label="Simulation mode"
      >
        {OPTIONS.map((option) => (
          <Label
            key={option.mode}
            htmlFor={`mode-${option.mode}`}
            className="flex cursor-pointer flex-col items-start gap-2 rounded-xl border bg-card p-4 font-normal transition-colors hover:bg-muted/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:ring-2 has-[[data-state=checked]]:ring-primary/20"
          >
            <div className="flex w-full items-center justify-between">
              <span className="flex items-center gap-2 font-medium">
                <option.icon className="size-4 text-primary" aria-hidden />
                {option.title}
              </span>
              <RadioGroupItem id={`mode-${option.mode}`} value={option.mode} />
            </div>
            <span className="text-sm text-muted-foreground">{option.description}</span>
          </Label>
        ))}
      </RadioGroup>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {disabledReason ?? "Simulations never change live inventory or requests. Every run is saved to history."}
        </p>
        <Button
          size="lg"
          disabled={pending || disabledReason !== null}
          onClick={() =>
            run(() => runSimulationAction(mode), {
              onSuccess: (data) => {
                router.push(`/history/${data.id}`);
              },
              success: "Simulation completed and saved",
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <Play />}
          {pending ? "Running…" : "Run simulation"}
        </Button>
      </div>
    </div>
  );
};
