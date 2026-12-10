"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { createDepotAccountAction } from "@/actions/depot.actions";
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
import { useServerAction } from "@/hooks/use-server-action";
import { applyServerFieldErrors } from "@/lib/utils/form";
import { depotAccountSchema, type DepotAccountInput, type DepotAccountValues } from "@/lib/validations/schemas";

const EMPTY: DepotAccountInput = { depotName: "", officerName: "", email: "", password: "" };

/** Admin: creates a depot and the depot officer account that runs it. */
export const CreateDepotDialog = ({ trigger }: { trigger: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const form = useForm<DepotAccountInput, unknown, DepotAccountValues>({
    resolver: zodResolver(depotAccountSchema),
    defaultValues: EMPTY,
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(() => createDepotAccountAction(values), {
      success: `Depot "${values.depotName}" created. Share the sign-in details with its officer.`,
      onSuccess: () => {
        setOpen(false);
        form.reset(EMPTY);
      },
      onError: (result) => applyServerFieldErrors(form.setError, result.fieldErrors),
    }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Create depot account</DialogTitle>
            <DialogDescription>
              Creates a depot with an empty inventory and road network, and the depot officer account that runs it.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-4">
            <Field data-invalid={!!errors.depotName}>
              <FieldLabel htmlFor="depot-name-new">Depot name</FieldLabel>
              <Input id="depot-name-new" aria-invalid={!!errors.depotName} {...form.register("depotName")} />
              <FieldError errors={[errors.depotName]} />
            </Field>
            <Field data-invalid={!!errors.officerName}>
              <FieldLabel htmlFor="officer-name">Officer name</FieldLabel>
              <Input id="officer-name" autoComplete="off" aria-invalid={!!errors.officerName} {...form.register("officerName")} />
              <FieldError errors={[errors.officerName]} />
            </Field>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="officer-email">Officer email</FieldLabel>
              <Input
                id="officer-email"
                type="email"
                autoComplete="off"
                aria-invalid={!!errors.email}
                {...form.register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="officer-password">Initial password</FieldLabel>
              <Input
                id="officer-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.password}
                {...form.register("password")}
              />
              <FieldDescription>At least 8 characters. Give it to the officer securely.</FieldDescription>
              <FieldError errors={[errors.password]} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Create depot
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
