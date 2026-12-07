"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const DashboardError = ({ reset }: { error: Error & { digest?: string }; reset: () => void }) => {
  return (
    <Card className="mx-auto mt-10 w-full max-w-lg">
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-6" aria-hidden />
        </span>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">This page could not be loaded</h2>
          <p className="text-sm text-muted-foreground">
            The data could not be retrieved. Check that the database is reachable, then try again.
          </p>
        </div>
        <Button onClick={reset}>
          <RotateCcw /> Try again
        </Button>
      </CardContent>
    </Card>
  );
};

export default DashboardError;
