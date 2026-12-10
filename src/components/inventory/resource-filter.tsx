"use client";

import { usePathname, useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "all";

/** Filters the stock history by resource through the `?resource=` query. */
export const ResourceFilter = ({
  resources,
  value,
}: {
  resources: { id: string; code: string; name: string }[];
  value: string | undefined;
}) => {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Select
      value={value ?? ALL}
      onValueChange={(next) => router.push(next === ALL ? pathname : `${pathname}?resource=${encodeURIComponent(next)}`)}
    >
      <SelectTrigger className="w-56" aria-label="Filter by resource">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All resources</SelectItem>
        {resources.map((resource) => (
          <SelectItem key={resource.id} value={resource.id}>
            {resource.code} · {resource.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
