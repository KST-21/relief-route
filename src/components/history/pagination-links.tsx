import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Server-side pagination controls driven by the `page` search param. */
export const PaginationLinks = ({ basePath, page, pageCount, total }: { basePath: string; page: number; pageCount: number; total: number }) => {
  if (pageCount <= 1) return null;
  return (
    <nav className="flex items-center justify-between text-sm text-muted-foreground" aria-label="Pagination">
      <span>
        {total} runs · page {page} of {pageCount}
      </span>
      <div className="flex gap-1">
        {page > 1 ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={`${basePath}?page=${page - 1}`}>
              <ChevronLeft /> Previous
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft /> Previous
          </Button>
        )}
        {page < pageCount ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={`${basePath}?page=${page + 1}`}>
              Next <ChevronRight />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            Next <ChevronRight />
          </Button>
        )}
      </div>
    </nav>
  );
};
