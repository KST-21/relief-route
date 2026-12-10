"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import { setShelterRequestsAction } from "@/actions/shelter.actions";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useServerAction } from "@/hooks/use-server-action";
import { formatNumber } from "@/lib/utils/format";
import { shelterRequestsSchema, type ShelterRequestsValues } from "@/lib/validations/schemas";
import type { z } from "zod";

interface ResourceOption {
  id: string;
  code: string;
  name: string;
  unit: string;
  /** Omitted for shelter chiefs, who may not see depot stock. */
  availableQuantity?: number;
}

type FormInput = z.input<typeof shelterRequestsSchema>;

export const RequestsEditor = ({
  shelterId,
  resources,
  current,
  showStock = true,
}: {
  shelterId: string;
  resources: ResourceOption[];
  current: Record<string, number>;
  showStock?: boolean;
}) => {
  const { pending, run } = useServerAction();
  const form = useForm<FormInput, unknown, ShelterRequestsValues>({
    resolver: zodResolver(shelterRequestsSchema),
    values: {
      requests: resources.map((resource) => ({ resourceId: resource.id, quantity: current[resource.id] ?? 0 })),
    },
  });
  const { errors, isDirty } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(() => setShelterRequestsAction(shelterId, values), {
      success: "Supply requests saved",
      onSuccess: () => form.reset(values),
    }),
  );

  if (resources.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {showStock
          ? "Add resources in Inventory before configuring requests."
          : "The depot has not listed any supplies yet."}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Resource</TableHead>
              {showStock ? <TableHead className="text-right">Depot stock</TableHead> : null}
              <TableHead className="w-40 text-right">Requested</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resources.map((resource, index) => {
              const fieldError = errors.requests?.[index]?.quantity;
              return (
                <TableRow key={resource.id}>
                  <TableCell>
                    <label htmlFor={`request-${resource.id}`} className="font-medium">
                      {resource.name}
                    </label>
                    <span className="ml-1 text-xs text-muted-foreground">({resource.unit})</span>
                  </TableCell>
                  {showStock ? (
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatNumber(resource.availableQuantity ?? 0)}
                    </TableCell>
                  ) : null}
                  <TableCell className="text-right">
                    <Input
                      id={`request-${resource.id}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      className="ml-auto w-32 text-right tabular-nums"
                      aria-invalid={!!fieldError}
                      {...form.register(`requests.${index}.quantity`, { valueAsNumber: true })}
                    />
                    <FieldError className="mt-1 text-right" errors={[fieldError]} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Set a quantity to 0 to remove that request.</p>
        <Button type="submit" disabled={pending || !isDirty}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />}
          Save requests
        </Button>
      </div>
    </form>
  );
};
