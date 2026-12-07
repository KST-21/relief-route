"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { adjustStockAction } from "@/actions/inventory.actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useServerAction } from "@/hooks/use-server-action";
import { applyServerFieldErrors } from "@/lib/utils/form";
import { formatNumber } from "@/lib/utils/format";
import {
  stockAdjustmentSchema,
  type StockAdjustmentInput,
  type StockAdjustmentValues,
} from "@/lib/validations/schemas";

const MODES = [
  { value: "ADD", label: "Add stock" },
  { value: "REMOVE", label: "Remove stock" },
  { value: "SET", label: "Set exact level" },
] as const;

export const AdjustStockDialog = ({
  resource,
  trigger,
}: {
  resource: { id: string; name: string; unit: string; availableQuantity: number };
  trigger: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const form = useForm<StockAdjustmentInput, unknown, StockAdjustmentValues>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: { mode: "ADD", amount: 0, reason: "" },
  });
  const { errors } = form.formState;
  const [mode, amount] = useWatch({ control: form.control, name: ["mode", "amount"] });

  const current = resource.availableQuantity;
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const projected = mode === "ADD" ? current + safeAmount : mode === "REMOVE" ? current - safeAmount : safeAmount;

  const onSubmit = form.handleSubmit((values) => {
    if (projected < 0) {
      form.setError("amount", { message: `At most ${current} can be removed` });
      return;
    }
    run(() => adjustStockAction(resource.id, values), {
      success: `${resource.name} stock updated`,
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
      onError: (result) => applyServerFieldErrors(form.setError, result.fieldErrors),
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset({ mode: "ADD", amount: 0, reason: "" });
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Adjust {resource.name} stock</DialogTitle>
            <DialogDescription>
              Current level: {formatNumber(current)} {resource.unit}. Inventory can never go below zero.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-4">
            <Controller
              control={form.control}
              name="mode"
              render={({ field }) => (
                <RadioGroup value={field.value} onValueChange={field.onChange} className="grid grid-cols-3 gap-2">
                  {MODES.map((option) => (
                    <Label
                      key={option.value}
                      htmlFor={`mode-${option.value}`}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-xs has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
                    >
                      <RadioGroupItem id={`mode-${option.value}`} value={option.value} />
                      {option.label}
                    </Label>
                  ))}
                </RadioGroup>
              )}
            />
            <Field data-invalid={!!errors.amount}>
              <FieldLabel htmlFor="adjust-amount">{mode === "SET" ? "New level" : "Amount"}</FieldLabel>
              <Input
                id="adjust-amount"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                aria-invalid={!!errors.amount}
                {...form.register("amount", { valueAsNumber: true })}
              />
              <FieldError errors={[errors.amount]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="adjust-reason">Reason (optional)</FieldLabel>
              <Input id="adjust-reason" placeholder="e.g. Delivery received" {...form.register("reason")} />
            </Field>
            <p className="rounded-lg bg-muted px-3 py-2 text-sm">
              New level:{" "}
              <strong className={projected < 0 ? "text-destructive" : "tabular-nums"}>
                {projected < 0 ? "invalid (below zero)" : `${formatNumber(projected)} ${resource.unit}`}
              </strong>
            </p>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || projected < 0}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Apply adjustment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
