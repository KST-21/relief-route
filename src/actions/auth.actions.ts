"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HOME_BY_ROLE, requireUser } from "@/lib/auth/access";
import { endSession, setSelectedDepotCookie, startSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { AppError, runAction } from "@/lib/errors";
import { idSchema, type LoginInput } from "@/lib/validations/schemas";
import { authenticate } from "@/services/account.service";
import { resubmitRegistration, submitRegistration, type UploadedImage } from "@/services/registration.service";

export const loginAction = async (input: LoginInput) => {
  return runAction(async () => {
    const user = await authenticate(input);
    await startSession(user.id);
    return { redirectTo: HOME_BY_ROLE[user.role] };
  });
};

export const logoutAction = async () => {
  await endSession();
  redirect("/login");
};

/* ------------------------- Shelter chief registration ------------------------- */

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};

const readShelterFields = (form: FormData) => ({
  depotId: text(form, "depotId"),
  code: text(form, "code"),
  name: text(form, "shelterName"),
  population: Number(text(form, "population")),
  urgency: text(form, "urgency") as never,
});

const readImages = async (form: FormData): Promise<UploadedImage[]> => {
  const files = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
  return Promise.all(
    files.map(async (file) => ({ contentType: file.type, data: new Uint8Array(await file.arrayBuffer()) })),
  );
};

/** Public sign-up: creates the chief's account and a pending registration, then signs in. */
export const registerShelterAction = async (form: FormData) => {
  return runAction(async () => {
    const user = await submitRegistration({
      account: { name: text(form, "accountName"), email: text(form, "email"), password: text(form, "password") },
      shelter: readShelterFields(form),
      images: await readImages(form),
    });
    await startSession(user.id);
    return { redirectTo: HOME_BY_ROLE.SHELTER_CHIEF };
  });
};

export const resubmitRegistrationAction = async (form: FormData) => {
  return runAction(async () => {
    const user = await requireUser(["SHELTER_CHIEF"]);
    await resubmitRegistration(user.id, { shelter: readShelterFields(form), images: await readImages(form) });
    revalidatePath("/", "layout");
    return null;
  });
};

/* ------------------------------- Admin depot view ------------------------------- */

/** Switches the depot an admin is viewing. */
export const selectDepotAction = async (depotId: string) => {
  return runAction(async () => {
    await requireUser(["ADMIN"]);
    const id = idSchema.parse(depotId);
    if (!(await prisma.depot.count({ where: { id } }))) throw new AppError("NOT_FOUND", "Depot was not found.");
    await setSelectedDepotCookie(id);
    revalidatePath("/", "layout");
    return null;
  });
};
