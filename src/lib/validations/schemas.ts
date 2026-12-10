/**
 * Zod schemas for every user-controlled input. Shared by client forms
 * (React Hook Form resolver) and server actions / route handlers, so the
 * same rules are enforced on both sides.
 */
import { z } from "zod";
import { RUN_MODES, STRATEGIES, URGENCY_LEVELS } from "@/types/domain";

const MAX_QUANTITY = 1_000_000;

const quantity = (label: string) =>
  z
    .number({ error: `${label} is required` })
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`)
    .max(MAX_QUANTITY, `${label} must be at most ${MAX_QUANTITY.toLocaleString()}`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .transform((value) => (value ? value : undefined));

/* ---------------------------- Shelters ---------------------------- */

export const shelterCodeSchema = z
  .string()
  .trim()
  .min(1, "Shelter ID is required")
  .max(20, "Shelter ID must be at most 20 characters")
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "Use letters, digits, '-' or '_' (e.g. A-01)")
  .transform((value) => value.toUpperCase());

export const shelterFormSchema = z.object({
  code: shelterCodeSchema,
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be at most 100 characters"),
  population: z
    .number({ error: "Population is required" })
    .int("Population must be a whole number")
    .positive("Population must be greater than zero")
    .max(10_000_000, "Population is unrealistically large"),
  urgency: z.enum(URGENCY_LEVELS, { error: "Select a valid urgency level" }),
});
export type ShelterFormInput = z.input<typeof shelterFormSchema>;
export type ShelterFormValues = z.output<typeof shelterFormSchema>;

export const shelterUpdateSchema = shelterFormSchema.omit({ code: true });
export type ShelterUpdateValues = z.output<typeof shelterUpdateSchema>;

export const shelterRequestsSchema = z.object({
  requests: z
    .array(
      z.object({
        resourceId: z.string().min(1),
        quantity: quantity("Requested quantity"),
      }),
    )
    .refine(
      (rows) => new Set(rows.map((row) => row.resourceId)).size === rows.length,
      "Each resource can only appear once",
    ),
});
export type ShelterRequestsValues = z.output<typeof shelterRequestsSchema>;

/* ---------------------------- Resources --------------------------- */

export const resourceCodeSchema = z
  .string()
  .trim()
  .min(1, "Resource ID is required")
  .max(30, "Resource ID must be at most 30 characters")
  .regex(/^[A-Za-z][A-Za-z0-9_-]*$/, "Start with a letter; use letters, digits, '-' or '_'")
  .transform((value) => value.toUpperCase());

const resourceDetails = {
  name: z.string().trim().min(1, "Name is required").max(80, "Name must be at most 80 characters"),
  unit: z.string().trim().min(1, "Unit is required").max(30, "Unit must be at most 30 characters"),
  description: optionalText(300),
};

export const resourceCreateSchema = z.object({
  code: resourceCodeSchema,
  ...resourceDetails,
  availableQuantity: quantity("Available quantity"),
});
export type ResourceCreateInput = z.input<typeof resourceCreateSchema>;
export type ResourceCreateValues = z.output<typeof resourceCreateSchema>;

export const resourceUpdateSchema = z.object(resourceDetails);
export type ResourceUpdateInput = z.input<typeof resourceUpdateSchema>;
export type ResourceUpdateValues = z.output<typeof resourceUpdateSchema>;

export const STOCK_ADJUSTMENT_MODES = ["ADD", "REMOVE", "SET"] as const;
export const stockAdjustmentSchema = z.object({
  mode: z.enum(STOCK_ADJUSTMENT_MODES),
  amount: quantity("Amount"),
  reason: optionalText(200),
});
export type StockAdjustmentInput = z.input<typeof stockAdjustmentSchema>;
export type StockAdjustmentValues = z.output<typeof stockAdjustmentSchema>;

/* ------------------------------ Roads ----------------------------- */

const travelTime = z
  .number({ error: "Travel time is required" })
  .int("Travel time must be whole minutes")
  .min(0, "Travel time cannot be negative")
  .max(10_000, "Travel time must be at most 10,000 minutes");

export const roadCreateSchema = z
  .object({
    fromNodeId: z.string().min(1, "Select a start node"),
    toNodeId: z.string().min(1, "Select an end node"),
    travelTime,
    blocked: z.boolean().default(false),
  })
  .refine((road) => road.fromNodeId !== road.toNodeId, {
    message: "A road must connect two different nodes",
    path: ["toNodeId"],
  });
export type RoadCreateInput = z.input<typeof roadCreateSchema>;
export type RoadCreateValues = z.output<typeof roadCreateSchema>;

export const roadUpdateSchema = z.object({
  travelTime: travelTime.optional(),
  blocked: z.boolean().optional(),
});
export type RoadUpdateValues = z.output<typeof roadUpdateSchema>;

export const nodePositionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

/* ---------------------------- Scenario ---------------------------- */

export const scenarioSchema = z.object({
  name: z.string().trim().min(1, "Scenario name is required").max(100, "Name must be at most 100 characters"),
  description: optionalText(500),
});
export type ScenarioInput = z.input<typeof scenarioSchema>;
export type ScenarioValues = z.output<typeof scenarioSchema>;

export const depotSchema = z.object({
  name: z.string().trim().min(1, "Depot name is required").max(100),
});

export const resetDemoSchema = z.object({
  clearHistory: z.boolean().default(false),
});

/* --------------------------- Simulation --------------------------- */

export const runSimulationSchema = z.object({
  mode: z.enum(RUN_MODES, { error: "Select a valid simulation mode" }),
});

export const idSchema = z.string().min(1).max(64);

/* --------------------------- Allocation --------------------------- */

export const commitAllocationSchema = z.object({
  strategy: z.enum(STRATEGIES).nullable(),
  note: optionalText(300),
  items: z
    .array(
      z.object({
        shelterId: idSchema,
        resourceId: idSchema,
        quantity: quantity("Quantity").positive("Quantity must be greater than zero"),
      }),
    )
    .min(1, "Allocate at least one unit before confirming")
    .max(10_000, "Too many allocation lines")
    .refine(
      (items) => new Set(items.map((item) => `${item.shelterId}:${item.resourceId}`)).size === items.length,
      "Each shelter and resource pair can only appear once",
    ),
});
export type CommitAllocationInput = z.input<typeof commitAllocationSchema>;

/* ---------------------------- CSV import --------------------------- */

export const RESOURCE_IMPORT_MODES = ["ADD", "SET"] as const;
export type ResourceImportMode = (typeof RESOURCE_IMPORT_MODES)[number];

/** Blank name, unit or description keeps the current value for existing resources. */
export const resourceImportRowSchema = z.object({
  code: resourceCodeSchema,
  name: optionalText(80),
  unit: optionalText(30),
  description: optionalText(300),
  quantity: quantity("Quantity").optional(),
});
export type ResourceImportRow = z.input<typeof resourceImportRowSchema>;

export const resourceImportSchema = z.object({
  mode: z.enum(RESOURCE_IMPORT_MODES),
  /** Recorded on every stock change the import makes, after "CSV import: ". */
  reason: optionalText(200),
  rows: z
    .array(resourceImportRowSchema)
    .min(1, "The file has no rows to import")
    .max(1_000, "Import at most 1,000 rows at a time")
    .refine((rows) => new Set(rows.map((row) => row.code.trim().toUpperCase())).size === rows.length, {
      message: "Each resource ID can only appear once in the file",
    }),
});
export type ResourceImportInput = z.input<typeof resourceImportSchema>;

/* ------------------------- Accounts and access ------------------------- */

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .email("Enter a valid email address")
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Use at most 128 characters");

const personName = z.string().trim().min(1, "Name is required").max(100, "Name must be at most 100 characters");

export const loginSchema = z.object({
  email: emailSchema,
  // Any length is accepted here; length rules apply when passwords are set.
  password: z.string().min(1, "Password is required").max(128),
});
export type LoginInput = z.input<typeof loginSchema>;

export const depotAccountSchema = z.object({
  depotName: z.string().trim().min(1, "Depot name is required").max(100, "Name must be at most 100 characters"),
  officerName: personName,
  email: emailSchema,
  password: passwordSchema,
});
export type DepotAccountInput = z.input<typeof depotAccountSchema>;
export type DepotAccountValues = z.output<typeof depotAccountSchema>;

/** Shelter details a chief submits for verification (same rules as officer-created shelters). */
export const registrationShelterSchema = shelterFormSchema.extend({
  depotId: z.string().min(1, "Select the depot that supplies your shelter").max(64),
});
export type RegistrationShelterInput = z.input<typeof registrationShelterSchema>;

export const registrationAccountSchema = z.object({
  name: personName,
  email: emailSchema,
  password: passwordSchema,
});
export type RegistrationAccountInput = z.input<typeof registrationAccountSchema>;

export const registrationReviewSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    note: optionalText(500),
  })
  .refine((review) => review.decision === "APPROVE" || Boolean(review.note), {
    message: "Explain why the registration is rejected",
    path: ["note"],
  });
export type RegistrationReviewInput = z.input<typeof registrationReviewSchema>;
