"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Send } from "lucide-react";
import { z } from "zod";
import { registerShelterAction, resubmitRegistrationAction } from "@/actions/auth.actions";
import { ImagePicker, type PickedImage } from "@/components/auth/image-picker";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-server-action";
import { REGISTRATION_IMAGE_MAX, REGISTRATION_IMAGE_MIN } from "@/lib/constants/registration";
import { applyServerFieldErrors } from "@/lib/utils/form";
import { emailSchema, passwordSchema, shelterFormSchema } from "@/lib/validations/schemas";
import { URGENCY_LABEL, URGENCY_LEVELS, type UrgencyLevel } from "@/types/domain";

const shelterFields = z.object({
  depotId: z.string().min(1, "Select the depot that supplies your shelter"),
  code: shelterFormSchema.shape.code,
  shelterName: shelterFormSchema.shape.name,
  population: shelterFormSchema.shape.population,
  urgency: shelterFormSchema.shape.urgency,
});

const accountFields = z.object({
  accountName: z.string().trim().min(1, "Your name is required").max(100, "Name must be at most 100 characters"),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
});

const registerSchema = shelterFields.extend(accountFields.shape).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});
type FormInput = z.input<typeof registerSchema>;
type FormValues = z.output<typeof registerSchema>;

export interface RegistrationDefaults {
  depotId: string;
  code: string;
  name: string;
  population: number;
  urgency: UrgencyLevel;
}

/**
 * Shelter chief registration: account, shelter details and 5–10 photos.
 * In "resubmit" mode (after a rejection) the account fields are hidden.
 */
export const ShelterRegistrationForm = ({
  depots,
  mode,
  defaults,
}: {
  depots: { id: string; name: string }[];
  mode: "register" | "resubmit";
  defaults?: RegistrationDefaults;
}) => {
  const router = useRouter();
  const { pending, run } = useServerAction();
  const [images, setImages] = useState<PickedImage[]>([]);
  const [imageError, setImageError] = useState<string>();
  const isRegister = mode === "register";

  const form = useForm<FormInput, unknown, FormValues>({
    // Resubmitting keeps the existing account, so only the shelter fields are validated.
    resolver: zodResolver(isRegister ? registerSchema : (shelterFields as unknown as typeof registerSchema)),
    defaultValues: {
      depotId: defaults?.depotId ?? (depots.length === 1 ? depots[0].id : ""),
      code: defaults?.code ?? "",
      shelterName: defaults?.name ?? "",
      population: defaults?.population ?? (undefined as unknown as number),
      urgency: defaults?.urgency ?? "MEDIUM",
      accountName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });
  const { errors } = form.formState;

  const validateImages = () => {
    if (images.length < REGISTRATION_IMAGE_MIN || images.length > REGISTRATION_IMAGE_MAX) {
      setImageError(`Add ${REGISTRATION_IMAGE_MIN}–${REGISTRATION_IMAGE_MAX} photos (${images.length} added)`);
      return false;
    }
    setImageError(undefined);
    return true;
  };

  const onSubmit = form.handleSubmit(
    (values) => {
      if (!validateImages()) return;
      const data = new FormData();
      data.set("depotId", values.depotId);
      data.set("code", values.code);
      data.set("shelterName", values.shelterName);
      data.set("population", String(values.population));
      data.set("urgency", values.urgency);
      if (isRegister) {
        data.set("accountName", values.accountName);
        data.set("email", values.email);
        data.set("password", values.password);
      }
      for (const image of images) data.append("images", image.file);

      run(() => (isRegister ? registerShelterAction(data) : resubmitRegistrationAction(data)), {
        success: isRegister ? "Registration submitted for review" : "Registration sent for review again",
        onSuccess: () => {
          router.replace("/my-shelter");
          router.refresh();
        },
        onError: (result) => {
          const { images: imagesMessage, name, ...rest } = result.fieldErrors ?? {};
          if (imagesMessage) setImageError(imagesMessage);
          applyServerFieldErrors(form.setError, { ...rest, ...(name ? { shelterName: name } : {}) });
        },
      });
    },
    () => validateImages(),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {isRegister ? (
        <FieldSet>
          <FieldLegend>Your account</FieldLegend>
          <FieldDescription>You will sign in with this email as the shelter chief.</FieldDescription>
          <FieldGroup>
            <Field data-invalid={!!errors.accountName}>
              <FieldLabel htmlFor="reg-account-name">Your name</FieldLabel>
              <Input id="reg-account-name" autoComplete="name" aria-invalid={!!errors.accountName} {...form.register("accountName")} />
              <FieldError errors={[errors.accountName]} />
            </Field>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="reg-email">Email</FieldLabel>
              <Input id="reg-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register("email")} />
              <FieldError errors={[errors.email]} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="reg-password">Password</FieldLabel>
                <Input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  {...form.register("password")}
                />
                <FieldDescription>At least 8 characters.</FieldDescription>
                <FieldError errors={[errors.password]} />
              </Field>
              <Field data-invalid={!!errors.confirmPassword}>
                <FieldLabel htmlFor="reg-confirm">Confirm password</FieldLabel>
                <Input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.confirmPassword}
                  {...form.register("confirmPassword")}
                />
                <FieldError errors={[errors.confirmPassword]} />
              </Field>
            </div>
          </FieldGroup>
        </FieldSet>
      ) : null}

      <FieldSet>
        <FieldLegend>Shelter</FieldLegend>
        <FieldDescription>The depot officer checks these details against your photos.</FieldDescription>
        <FieldGroup>
          <Field data-invalid={!!errors.depotId}>
            <FieldLabel htmlFor="reg-depot">Supplying depot</FieldLabel>
            <Controller
              control={form.control}
              name="depotId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="reg-depot" className="w-full" aria-invalid={!!errors.depotId}>
                    <SelectValue placeholder="Select a depot" />
                  </SelectTrigger>
                  <SelectContent>
                    {depots.map((depot) => (
                      <SelectItem key={depot.id} value={depot.id}>
                        {depot.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[errors.depotId]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <Field data-invalid={!!errors.code}>
              <FieldLabel htmlFor="reg-code">Shelter ID</FieldLabel>
              <Input id="reg-code" placeholder="e.g. E-05" autoComplete="off" aria-invalid={!!errors.code} {...form.register("code")} />
              <FieldError errors={[errors.code]} />
            </Field>
            <Field data-invalid={!!errors.shelterName}>
              <FieldLabel htmlFor="reg-shelter-name">Shelter name</FieldLabel>
              <Input id="reg-shelter-name" aria-invalid={!!errors.shelterName} {...form.register("shelterName")} />
              <FieldError errors={[errors.shelterName]} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.population}>
              <FieldLabel htmlFor="reg-population">Population</FieldLabel>
              <Input
                id="reg-population"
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
              <FieldLabel htmlFor="reg-urgency">Urgency</FieldLabel>
              <Controller
                control={form.control}
                name="urgency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="reg-urgency" className="w-full" aria-invalid={!!errors.urgency}>
                      <SelectValue placeholder="Select urgency" />
                    </SelectTrigger>
                    <SelectContent>
                      {URGENCY_LEVELS.map((level) => (
                        <SelectItem key={level} value={level}>
                          {URGENCY_LABEL[level]}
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
      </FieldSet>

      <FieldSet>
        <FieldLegend>
          Photos of the shelter ({REGISTRATION_IMAGE_MIN}–{REGISTRATION_IMAGE_MAX})
        </FieldLegend>
        <ImagePicker
          images={images}
          onChange={(next) => {
            setImages(next);
            if (imageError && next.length >= REGISTRATION_IMAGE_MIN) setImageError(undefined);
          }}
          error={imageError}
          disabled={pending}
        />
      </FieldSet>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        {isRegister ? "Submit for verification" : "Send for review again"}
      </Button>
    </form>
  );
};
