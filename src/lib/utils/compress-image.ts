/**
 * Browser-only: downscales and re-encodes a photo as JPEG so a full set of
 * registration photos fits comfortably in one upload. Tries lower quality,
 * then smaller dimensions, until the file is at most `maxBytes`.
 */
export const compressImage = async (
  file: File,
  { maxDimension = 1600, maxBytes = 400 * 1024 }: { maxDimension?: number; maxBytes?: number } = {},
): Promise<File> => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`"${file.name}" could not be read as an image. Use a JPEG, PNG or WebP photo.`);
  }
  try {
    let scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 5; attempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot process images.");
      // JPEG has no transparency: paint transparent areas white, not black.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.7, 0.58]) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && blob.size <= maxBytes) {
          const name = file.name.replace(/\.[^.]+$/, "") || "photo";
          return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
        }
      }
      scale *= 0.75;
    }
    throw new Error(`"${file.name}" is too large to upload.`);
  } finally {
    bitmap.close();
  }
};
