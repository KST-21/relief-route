"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { createShelterAction, updateShelterAction } from "@/actions/shelter.actions";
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-server-action";
import { applyServerFieldErrors } from "@/lib/utils/form";
import { shelterFormSchema, type ShelterFormInput, type ShelterFormValues } from "@/lib/validations/schemas";
import { URGENCY_LABEL, URGENCY_LEVELS, URGENCY_PRIORITY, type UrgencyLevel } from "@/types/domain";

interface ExistingShelter {
  id: string;
  code: string;
  name: string;
  population: number;
  urgency: UrgencyLevel;
}

export const ShelterFormDialog = ({
  shelter,
  trigger,
}: {
  shelter?: ExistingShelter;
  trigger: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const isEdit = Boolean(shelter);
  const { pending, run } = useServerAction();

  const form = useForm<ShelterFormInput, unknown, ShelterFormValues>({
    resolver: zodResolver(shelterFormSchema),
    defaultValues: shelter
      ? { code: shelter.code, name: shelter.name, population: shelter.population, urgency: shelter.urgency }
      : { code: "", name: "", population: undefined as unknown as number, urgency: "MEDIUM" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    run(
      () =>
        shelter
          ? updateShelterAction(shelter.id, {
              name: values.name,
              population: values.population,
              urgency: values.urgency,
            })
          : createShelterAction(values),
      {
        success: isEdit ? `Shelter ${values.code} updated` : `Shelter ${values.code} registered`,
        onSuccess: () => {
          setOpen(false);
          if (!isEdit) form.reset();
        },
        onError: (result) => applyServerFieldErrors(form.setError, result.fieldErrors),
      },
    );
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && shelter) form.reset({ ...shelter });
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{isEdit ? `Edit shelter ${shelter?.code}` : "Register shelter"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Update the shelter's details. The shelter ID cannot be changed."
                : "For shelters that cannot register online. Shelters you add are verified immediately, and a road-network node is created for them; connect it in the Route Planner."}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="py-4">
            <Field data-invalid={!!errors.code}>
              <FieldLabel htmlFor="shelter-code">Shelter ID</FieldLabel>
              <Input
                id="shelter-code"
                placeholder="e.g. E-05"
                autoComplete="off"
                disabled={isEdit}
                aria-invalid={!!errors.code}
                {...form.register("code")}
              />
              {!isEdit ? <FieldDescription>Unique. Letters, digits, “-” or “_”.</FieldDescription> : null}
              <FieldError errors={[errors.code]} />
            </Field>

            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="shelter-name">Name</FieldLabel>
              <Input id="shelter-name" aria-invalid={!!errors.name} {...form.register("name")} />
              <FieldError errors={[errors.name]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.population}>
                <FieldLabel htmlFor="shelter-population">Population</FieldLabel>
                <Input
                  id="shelter-population"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  aria-invalid={!!errors.population}
                  {...form.register("population", { valueAsNumber: true })}
                />
                <FieldError errors={[errors.population]} />
              </Field>

              <Field data-invalid={!!errors.urgency}>
                <FieldLabel htmlFor="shelter-urgency">Urgency</FieldLabel>
                <Controller
                  control={form.control}
                  name="urgency"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="shelter-urgency" className="w-full" aria-invalid={!!errors.urgency}>
                        <SelectValue placeholder="Select urgency" />
                      </SelectTrigger>
                      <SelectContent>
                        {URGENCY_LEVELS.map((level) => (
                          <SelectItem key={level} value={level}>
                            {URGENCY_LABEL[level]} (priority {URGENCY_PRIORITY[level]})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.urgency]} />
              </Field>
            </div>
          </FieldGroup>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Register shelter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
