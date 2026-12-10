import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { ClipboardCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { RegistrationStatusBadge, UrgencyBadge } from "@/components/shared/badges";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageDepot } from "@/lib/auth/access";
import { formatNumber } from "@/lib/utils/format";
import { listRegistrations, type RegistrationListItem } from "@/services/registration.service";
import Loading from "../loading";

export const metadata: Metadata = { title: "Registrations" };

const RegistrationsPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <RegistrationsContent />
    </Suspense>
  );
};

export default RegistrationsPage;

const RegistrationsTable = ({ rows }: { rows: RegistrationListItem[] }) => (
  <div className="overflow-x-auto rounded-lg border">
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Shelter</TableHead>
          <TableHead>Chief</TableHead>
          <TableHead className="text-right">Population</TableHead>
          <TableHead>Urgency</TableHead>
          <TableHead className="text-right">Photos</TableHead>
          <TableHead>Submitted</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <Link href={`/registrations/${row.id}`} className="font-medium text-primary hover:underline">
                {row.code}
              </Link>
              <span className="block text-xs text-muted-foreground">{row.name}</span>
            </TableCell>
            <TableCell>
              {row.user.name}
              <span className="block text-xs text-muted-foreground">{row.user.email}</span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(row.population)}</TableCell>
            <TableCell>
              <UrgencyBadge urgency={row.urgency} />
            </TableCell>
            <TableCell className="text-right tabular-nums">{row.imageCount}</TableCell>
            <TableCell className="text-muted-foreground">
              <DateTime value={row.submittedAt} />
            </TableCell>
            <TableCell>
              <RegistrationStatusBadge status={row.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);

const RegistrationsContent = async () => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const registrations = await listRegistrations(depot.id);
  const pending = registrations.filter((row) => row.status === "PENDING");
  const reviewed = registrations.filter((row) => row.status !== "PENDING");

  return (
    <>
      <PageHeader
        title="Shelter registrations"
        description="Shelters that registered online. Check each one's photos before verifying it; verified shelters can request supplies."
      />
      <Card>
        <CardHeader>
          <CardTitle>Waiting for review</CardTitle>
          <CardDescription>Oldest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No registrations to review"
              description="New shelter registrations for this depot will appear here."
            />
          ) : (
            <RegistrationsTable rows={pending} />
          )}
        </CardContent>
      </Card>
      {reviewed.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Reviewed</CardTitle>
          </CardHeader>
          <CardContent>
            <RegistrationsTable rows={reviewed} />
          </CardContent>
        </Card>
      ) : null}
    </>
  );
};
