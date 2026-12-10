"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import {
  createResourceAction,
  updateResourceAction,
} from "@/actions/inventory.actions";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { applyServerFieldErrors } from "@/lib/utils/form";
import {
  resourceCreateSchema,
  type ResourceCreateInput,
  type ResourceCreateValues,
} from "@/lib/validations/schemas";

interface ExistingResource {
  id: string;
  code: string;
  name: string;
  unit: string;
  description: string | null;
  availableQuantity: number;
}

export const ResourceFormDialog = ({
  resource,
  trigger,
}: {
  resource?: ExistingResource;
  trigger: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const isEdit = Boolean(resource);
  const { pending, run } = useServerAction();

  const defaults = (): ResourceCreateInput =>
    resource
      ? {
          code: resource.code,
          name: resource.name,
          unit: resource.unit,
          description: resource.description ?? "",
          availableQuantity: resource.availableQuantity,
        }
      : { code: "", name: "", unit: "", description: "", availableQuantity: 0 };

  // When editing, code and quantity are pre-filled (and read-only), so the
  // same schema applies; only name, unit and description are sent.
  const form = useForm<ResourceCreateInput, unknown, ResourceCreateValues>({
    resolver: zodResolver(resourceCreateSchema),
    defaultValues: defaults(),
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(
      () =>
        resource
          ? updateResourceAction(resource.id, {
              name: values.name,
              unit: values.unit,
              description: values.description,
            })
          : createResourceAction(values),
      {
        success: isEdit
          ? `Resource ${values.code} updated`
          : `Resource ${values.code} added`,
        onSuccess: () => {
          setOpen(false);
          if (!isEdit) form.reset(defaults());
        },
        onError: (result) =>
          applyServerFieldErrors(form.setError, result.fieldErrors),
      },
    ),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset(defaults());
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {isEdit ? `Edit ${resource?.name}` : "Add resource"}
            </DialogTitle>
          </DialogHeader>
          <FieldGroup className="py-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.code}>
                <FieldLabel htmlFor="resource-code">Resource ID</FieldLabel>
                <Input
                  id="resource-code"
                  placeholder="e.g. BLANKETS"
                  autoComplete="off"
                  disabled={isEdit}
                  aria-invalid={!!errors.code}
                  {...form.register("code")}
                />
                <FieldError errors={[errors.code]} />
              </Field>
              <Field data-invalid={!!errors.unit}>
                <FieldLabel htmlFor="resource-unit">Unit</FieldLabel>
                <Input
                  id="resource-unit"
                  placeholder="e.g. pieces"
                  aria-invalid={!!errors.unit}
                  {...form.register("unit")}
                />
                <FieldError errors={[errors.unit]} />
              </Field>
            </div>
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="resource-name">Name</FieldLabel>
              <Input
                id="resource-name"
                aria-invalid={!!errors.name}
                {...form.register("name")}
              />
              <FieldError errors={[errors.name]} />
            </Field>
            {!isEdit ? (
              <Field data-invalid={!!errors.availableQuantity}>
                <FieldLabel htmlFor="resource-qty">
                  Initial available quantity
                </FieldLabel>
                <Input
                  id="resource-qty"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  aria-invalid={!!errors.availableQuantity}
                  {...form.register("availableQuantity", {
                    valueAsNumber: true,
                  })}
                />
                <FieldError errors={[errors.availableQuantity]} />
              </Field>
            ) : null}
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="resource-description">
                Description (optional)
              </FieldLabel>
              <Textarea
                id="resource-description"
                rows={2}
                {...form.register("description")}
              />
              <FieldError errors={[errors.description]} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Add resource"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
