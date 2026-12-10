"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, FileUp, Loader2 } from "lucide-react";
import { importResourcesAction } from "@/actions/inventory.actions";
import { Badge } from "@/components/ui/badge";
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useServerAction } from "@/hooks/use-server-action";
import {
  INVENTORY_CSV_TEMPLATE,
  parseInventoryCsv,
  previewInventoryImport,
  type ImportAction,
  type InventoryCsvResource,
  type ParsedCsvRow,
} from "@/lib/inventory-csv";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/utils/format";
import type { ResourceImportMode } from "@/lib/validations/schemas";

const MAX_FILE_BYTES = 1_000_000;

const ACTION_LABEL: Record<ImportAction, string> = {
  CREATE: "New",
  UPDATE: "Update",
  UNCHANGED: "No change",
  ERROR: "Error",
};

const ACTION_CLASS: Record<ImportAction, string> = {
  CREATE: "border-success/30 bg-success/10 text-success",
  UPDATE: "border-primary/30 bg-primary/10 text-primary",
  UNCHANGED: "text-muted-foreground",
  ERROR: "border-destructive/30 bg-destructive/10 text-destructive",
};

const downloadTemplate = () => {
  const url = URL.createObjectURL(
    new Blob([INVENTORY_CSV_TEMPLATE], { type: "text/csv" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "reliefroute-inventory-template.csv";
  link.click();
  URL.revokeObjectURL(url);
};

export const ImportCsvDialog = ({
  resources,
  trigger,
}: {
  resources: InventoryCsvResource[];
  trigger: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ResourceImportMode>("ADD");
  const [reason, setReason] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedCsvRow[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { pending, run } = useServerAction();

  const preview = useMemo(
    () => (rows ? previewInventoryImport(rows, resources, mode) : []),
    [rows, resources, mode],
  );
  const counts = preview.reduce<Record<ImportAction, number>>(
    (total, row) => ({ ...total, [row.action]: total[row.action] + 1 }),
    { CREATE: 0, UPDATE: 0, UNCHANGED: 0, ERROR: 0 },
  );
  const changes = counts.CREATE + counts.UPDATE;

  const reset = () => {
    setRows(null);
    setFileName(null);
    setFileError(null);
    setMode("ADD");
    setReason("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const onFile = async (file: File | undefined) => {
    setRows(null);
    setFileError(null);
    setFileName(file?.name ?? null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileError("The file is larger than 1 MB.");
      return;
    }
    try {
      const parsed = parseInventoryCsv(await file.text());
      if (parsed.length === 0)
        setFileError("The file has a header but no rows.");
      else setRows(parsed);
    } catch (error) {
      setFileError(
        error instanceof Error ? error.message : "The file could not be read.",
      );
    }
  };

  const apply = () =>
    run(
      () =>
        importResourcesAction({
          mode,
          reason,
          rows: preview
            .filter((row) => row.action !== "UNCHANGED")
            .flatMap((row) => (row.input ? [row.input] : [])),
        }),
      {
        onSuccess: () => {
          setOpen(false);
          reset();
        },
        success: `Imported ${counts.CREATE} new and ${counts.UPDATE} updated resource${counts.CREATE + counts.UPDATE === 1 ? "" : "s"}`,
      },
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import inventory from CSV</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="inventory-csv">CSV file</FieldLabel>
            <Input
              ref={fileInput}
              id="inventory-csv"
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => onFile(event.target.files?.[0])}
            />
            <FieldDescription>
              <button
                type="button"
                className="text-primary underline-offset-4 hover:underline"
                onClick={downloadTemplate}
              >
                Download template
              </button>
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel>Quantity column</FieldLabel>
            <RadioGroup
              value={mode}
              onValueChange={(value) => setMode(value as ResourceImportMode)}
              className="gap-2"
            >
              <Label className="font-normal">
                <RadioGroupItem value="ADD" />
                Add the quantity to current stock (deliveries)
              </Label>
              <Label className="font-normal">
                <RadioGroupItem value="SET" />
                Set stock to the quantity
              </Label>
            </RadioGroup>
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="inventory-csv-reason">
              Reason (optional)
            </FieldLabel>
            <Input
              id="inventory-csv-reason"
              placeholder="e.g. Delivery from regional warehouse"
              maxLength={200}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        </div>

        {fileError ? (
          <p className="text-sm text-destructive">{fileError}</p>
        ) : null}

        {rows ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">{fileName}:</span>
              {(Object.keys(counts) as ImportAction[])
                .filter((action) => counts[action] > 0)
                .map((action) => (
                  <Badge
                    key={action}
                    variant="outline"
                    className={ACTION_CLASS[action]}
                  >
                    {counts[action]} {ACTION_LABEL[action].toLowerCase()}
                  </Badge>
                ))}
            </div>
            <div className="max-h-72 overflow-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12">Line</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead>Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.map((row) => (
                    <TableRow key={row.line}>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {row.line}
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{row.code || "—"}</span>
                        <span className="block text-xs text-muted-foreground">
                          {[row.name, row.unit].filter(Boolean).join(" · ")}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-sm tabular-nums">
                        {row.stockAfter === null
                          ? "—"
                          : row.stockBefore === null ||
                              row.stockBefore === row.stockAfter
                            ? formatNumber(row.stockAfter)
                            : `${formatNumber(row.stockBefore)} → ${formatNumber(row.stockAfter)}`}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(ACTION_CLASS[row.action])}
                        >
                          {ACTION_LABEL[row.action]}
                        </Badge>
                        {row.errors.length > 0 ? (
                          <span className="mt-1 block text-xs text-destructive">
                            {row.errors.join("; ")}
                          </span>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {counts.ERROR > 0 ? (
              <p className="text-sm text-destructive">
                Fix the rows marked Error and choose the file again.
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!rows || counts.ERROR > 0 || changes === 0 || pending}
            onClick={apply}
          >
            {pending ? <Loader2 className="animate-spin" /> : <FileUp />}
            {changes === 0
              ? "Import"
              : `Import ${changes} change${changes === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const ExportCsvButton = () => (
  <Button variant="outline" asChild>
    <a href="/api/resources/export" download>
      <Download /> Export CSV
    </a>
  </Button>
);
