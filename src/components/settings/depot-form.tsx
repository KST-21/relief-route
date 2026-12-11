"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { updateDepotAction } from "@/actions/scenario.actions";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { depotSchema } from "@/lib/validations/schemas";
import type { z } from "zod";

type DepotInput = z.input<typeof depotSchema>;

export const DepotForm = ({ depot }: { depot: { name: string } }) => {
  const { pending, run } = useServerAction();
  const form = useForm<DepotInput>({
    resolver: zodResolver(depotSchema),
    values: { name: depot.name },
  });
  const { errors, isDirty } = form.formState;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) =>
        run(() => updateDepotAction(values), { success: "Depot renamed" }),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="depot-name">Depot name</FieldLabel>
          <Input id="depot-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <div>
          <Button type="submit" disabled={pending || !isDirty}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Save depot
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
};
