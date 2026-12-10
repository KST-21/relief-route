"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { reviewRegistrationAction } from "@/actions/registration.actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";

/** Approve (after confirming the photos were reviewed) or reject with a reason. */
export const ReviewPanel = ({ registrationId, code, imageCount }: { registrationId: string; code: string; imageCount: number }) => {
  const router = useRouter();
  const { pending, run } = useServerAction();
  const [reviewed, setReviewed] = useState(false);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string>();

  const submit = (decision: "APPROVE" | "REJECT") => {
    if (decision === "REJECT" && !note.trim()) {
      setNoteError("Explain why the registration is rejected");
      return;
    }
    setNoteError(undefined);
    run(() => reviewRegistrationAction(registrationId, { decision, note: note.trim() || undefined }), {
      success: decision === "APPROVE" ? `Shelter ${code} verified and registered` : `Registration ${code} rejected`,
      onSuccess: () => router.refresh(),
      onError: (result) => setNoteError(result.fieldErrors?.note),
    });
  };

  return (
    <div className="space-y-5">
      <Label className="flex items-start gap-2 font-normal">
        <Checkbox checked={reviewed} onCheckedChange={(checked) => setReviewed(checked === true)} className="mt-0.5" />
        <span>
          I have reviewed all {imageCount} photos and they match the details given
          <span className="block text-xs text-muted-foreground">Required before the shelter can be verified.</span>
        </span>
      </Label>
      <Field data-invalid={!!noteError}>
        <FieldLabel htmlFor="review-note">Note to the shelter chief</FieldLabel>
        <Textarea
          id="review-note"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          aria-invalid={!!noteError}
        />
        <FieldDescription>Required when rejecting; the chief sees it and can resubmit.</FieldDescription>
        <FieldError errors={noteError ? [{ message: noteError }] : []} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => submit("APPROVE")} disabled={pending || !reviewed}>
          {pending ? <Loader2 className="animate-spin" /> : <Check />} Verify shelter
        </Button>
        <Button variant="outline" onClick={() => submit("REJECT")} disabled={pending}>
          <X /> Reject
        </Button>
      </div>
    </div>
  );
};
