"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { REGISTRATION_IMAGE_MAX, REGISTRATION_IMAGE_MIN } from "@/lib/constants/registration";
import { compressImage } from "@/lib/utils/compress-image";
import { cn } from "@/lib/utils";

export interface PickedImage {
  id: string;
  file: File;
  previewUrl: string;
}

/** Selects 5–10 shelter photos, compressing each in the browser as it is added. */
export const ImagePicker = ({
  images,
  onChange,
  error,
  disabled,
}: {
  images: PickedImage[];
  onChange: (images: PickedImage[]) => void;
  error?: string;
  disabled?: boolean;
}) => {
  const inputId = useId();
  const [processing, setProcessing] = useState(false);
  const latest = useRef(images);
  useEffect(() => {
    latest.current = images;
  }, [images]);

  // Release preview URLs when the picker goes away.
  useEffect(() => () => latest.current.forEach((image) => URL.revokeObjectURL(image.previewUrl)), []);

  const addFiles = async (files: File[]) => {
    const room = REGISTRATION_IMAGE_MAX - images.length;
    if (files.length > room) {
      toast.error(`You can add at most ${REGISTRATION_IMAGE_MAX} photos; ${files.length - room} were not added.`);
    }
    setProcessing(true);
    const added: PickedImage[] = [];
    for (const file of files.slice(0, Math.max(room, 0))) {
      try {
        const compressed = await compressImage(file);
        added.push({ id: crypto.randomUUID(), file: compressed, previewUrl: URL.createObjectURL(compressed) });
      } catch (reason) {
        toast.error(reason instanceof Error ? reason.message : `"${file.name}" could not be added.`);
      }
    }
    setProcessing(false);
    onChange([...images, ...added]);
  };

  const remove = (id: string) => {
    const image = images.find((entry) => entry.id === id);
    if (image) URL.revokeObjectURL(image.previewUrl);
    onChange(images.filter((entry) => entry.id !== id));
  };

  const full = images.length >= REGISTRATION_IMAGE_MAX;
  const countHint =
    images.length < REGISTRATION_IMAGE_MIN
      ? `${images.length} of at least ${REGISTRATION_IMAGE_MIN} photos`
      : `${images.length} of up to ${REGISTRATION_IMAGE_MAX} photos`;

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Selected photos">
        {images.map((image, index) => (
          <li key={image.id} className="group relative aspect-square overflow-hidden rounded-md border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
            <img src={image.previewUrl} alt={`Shelter photo ${index + 1}`} className="size-full object-cover" />
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              className="absolute top-1 right-1 size-6 opacity-90"
              onClick={() => remove(image.id)}
              disabled={disabled}
              aria-label={`Remove photo ${index + 1}`}
            >
              <X />
            </Button>
          </li>
        ))}
        {!full ? (
          <li>
            <label
              htmlFor={inputId}
              className={cn(
                "flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground transition-colors hover:bg-muted/60",
                (disabled || processing) && "pointer-events-none opacity-60",
                error && "border-destructive text-destructive",
              )}
            >
              {processing ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
              {processing ? "Processing…" : "Add photos"}
            </label>
          </li>
        ) : null}
      </ul>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        multiple
        className="sr-only"
        disabled={disabled || processing || full}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) void addFiles(files);
        }}
      />
      <p className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
        {error ?? countHint}. Show the building, sleeping areas, sanitation and any damage so the depot can verify the
        shelter.
      </p>
    </div>
  );
};
