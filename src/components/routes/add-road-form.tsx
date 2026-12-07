"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { createRoadAction } from "@/actions/route.actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-server-action";
import { applyServerFieldErrors } from "@/lib/utils/form";
import { roadCreateSchema, type RoadCreateInput, type RoadCreateValues } from "@/lib/validations/schemas";

export const AddRoadForm = ({ nodes }: { nodes: { id: string; label: string }[] }) => {
  const { pending, run } = useServerAction();
  const form = useForm<RoadCreateInput, unknown, RoadCreateValues>({
    resolver: zodResolver(roadCreateSchema),
    defaultValues: { fromNodeId: "", toNodeId: "", travelTime: 10, blocked: false },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(() => createRoadAction(values), {
      success: "Road added. Routes recalculated.",
      onSuccess: () => form.reset({ fromNodeId: "", toNodeId: "", travelTime: 10, blocked: false }),
      onError: (result) => applyServerFieldErrors(form.setError, result.fieldErrors),
    }),
  );

  const nodeSelect = (name: "fromNodeId" | "toNodeId", label: string) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={`road-${name}`}>{label}</FieldLabel>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={`road-${name}`} className="w-full" aria-invalid={!!errors[name]}>
              <SelectValue placeholder="Select node" />
            </SelectTrigger>
            <SelectContent>
              {nodes.map((node) => (
                <SelectItem key={node.id} value={node.id}>
                  {node.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      <FieldError errors={[errors[name]]} />
    </Field>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_8rem_auto_auto] lg:items-start">
      {nodeSelect("fromNodeId", "From")}
      {nodeSelect("toNodeId", "To")}
      <Field data-invalid={!!errors.travelTime}>
        <FieldLabel htmlFor="road-time">Minutes</FieldLabel>
        <Input
          id="road-time"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          aria-invalid={!!errors.travelTime}
          {...form.register("travelTime", { valueAsNumber: true })}
        />
        <FieldError errors={[errors.travelTime]} />
      </Field>
      <Controller
        control={form.control}
        name="blocked"
        render={({ field }) => (
          <Label className="flex h-9 items-center gap-2 font-normal lg:mt-6">
            <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
            Blocked
          </Label>
        )}
      />
      <Button type="submit" disabled={pending} className="lg:mt-6">
        {pending ? <Loader2 className="animate-spin" /> : <Plus />}
        Add road
      </Button>
    </form>
  );
};
