"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { updateDepotAction, updateScenarioAction } from "@/actions/scenario.actions";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { depotSchema, scenarioSchema, type ScenarioInput, type ScenarioValues } from "@/lib/validations/schemas";
import type { z } from "zod";

export const ScenarioForm = ({ scenario }: { scenario: { name: string; description: string | null } }) => {
  const { pending, run } = useServerAction();
  const form = useForm<ScenarioInput, unknown, ScenarioValues>({
    resolver: zodResolver(scenarioSchema),
    values: { name: scenario.name, description: scenario.description ?? "" },
  });
  const { errors, isDirty } = form.formState;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) =>
        run(() => updateScenarioAction(values), { success: "Scenario details saved" }),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="scenario-name">Scenario name</FieldLabel>
          <Input id="scenario-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field data-invalid={!!errors.description}>
          <FieldLabel htmlFor="scenario-description">Description</FieldLabel>
          <Textarea id="scenario-description" rows={3} {...form.register("description")} />
          <FieldError errors={[errors.description]} />
        </Field>
        <div>
          <Button type="submit" disabled={pending || !isDirty}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Save scenario
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
};

type DepotInput = z.input<typeof depotSchema>;

export const DepotForm = ({ depot }: { depot: { name: string } | null }) => {
  const { pending, run } = useServerAction();
  const form = useForm<DepotInput>({
    resolver: zodResolver(depotSchema),
    values: { name: depot?.name ?? "Central Supply Depot" },
  });
  const { errors, isDirty } = form.formState;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) =>
        run(() => updateDepotAction(values), { success: depot ? "Depot renamed" : "Depot created" }),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="depot-name">Depot name</FieldLabel>
          <Input id="depot-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <div>
          <Button type="submit" disabled={pending || (!!depot && !isDirty)}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} {depot ? "Save depot" : "Create depot"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
};
