/** Shelter registration photo rules, shared by the upload form and the server. */
export const REGISTRATION_IMAGE_MIN = 5;
export const REGISTRATION_IMAGE_MAX = 10;
/** Per photo, after the browser has downscaled it. */
export const REGISTRATION_IMAGE_MAX_BYTES = 1024 * 1024;
export const REGISTRATION_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type RegistrationImageType = (typeof REGISTRATION_IMAGE_TYPES)[number];

export const REGISTRATION_STATUS_LABEL = {
  PENDING: "Pending review",
  APPROVED: "Verified",
  REJECTED: "Rejected",
} as const;
