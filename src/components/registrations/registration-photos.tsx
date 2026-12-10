/**
 * Registration photos, served by /api/registration-images/:id (which checks
 * that the viewer may see them). Each opens full size in a new tab.
 */
export const RegistrationPhotos = ({ images, label }: { images: { id: string; position: number }[]; label: string }) => {
  if (images.length === 0) return <p className="text-sm text-muted-foreground">No photos were uploaded.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label={label}>
      {images.map((image) => (
        <li key={image.id}>
          <a
            href={`/api/registration-images/${image.id}`}
            target="_blank"
            rel="noopener"
            className="block aspect-square overflow-hidden rounded-md border bg-muted transition-opacity hover:opacity-90 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked image route */}
            <img
              src={`/api/registration-images/${image.id}`}
              alt={`Photo ${image.position + 1} (opens full size)`}
              loading="lazy"
              className="size-full object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  );
};
