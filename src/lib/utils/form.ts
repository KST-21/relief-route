import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/** Maps server-side field errors (e.g. duplicate IDs) onto form fields. */
export const applyServerFieldErrors = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string> | undefined,
) => {
  if (!fieldErrors) return;
  for (const [field, message] of Object.entries(fieldErrors)) {
    setError(field as Path<T>, { type: "server", message });
  }
};
