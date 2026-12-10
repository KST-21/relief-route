import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { RegistrationPhotos } from "@/components/registrations/registration-photos";
import { ReviewPanel } from "@/components/registrations/review-panel";
import { RegistrationStatusBadge, UrgencyBadge } from "@/components/shared/badges";
import { DateTime } from "@/components/shared/date-time";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageDepot } from "@/lib/auth/access";
import { AppError } from "@/lib/errors";
import { formatNumber } from "@/lib/utils/format";
import { getRegistration } from "@/services/registration.service";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Review registration" };

const loadRegistration = async (depotId: string, id: string) => {
  try {
    return await getRegistration(depotId, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
};

const RegistrationPage = ({ params }: { params: Promise<{ id: string }> }) => {
  return (
    <Suspense fallback={<Loading />}>
      <RegistrationContent params={params} />
    </Suspense>
  );
};

export default RegistrationPage;

const RegistrationContent = async ({ params }: { params: Promise<{ id: string }> }) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const { id } = await params;
  const registration = await loadRegistration(depot.id, id);

  return (
    <>
      <PageHeader
        title={`${registration.code} · ${registration.name}`}
        description={
          <>
            Submitted <DateTime value={registration.submittedAt} /> by {registration.user.name}
          </>
        }
        actions={<RegistrationStatusBadge status={registration.status} />}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Shelter details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Shelter ID</dt>
              <dd className="font-medium">{registration.code}</dd>
              <dt className="text-muted-foreground">Name</dt>
              <dd>{registration.name}</dd>
              <dt className="text-muted-foreground">Population</dt>
              <dd className="tabular-nums">{formatNumber(registration.population)}</dd>
              <dt className="text-muted-foreground">Urgency</dt>
              <dd>
                <UrgencyBadge urgency={registration.urgency} />
              </dd>
              <dt className="text-muted-foreground">Chief</dt>
              <dd className="min-w-0">
                {registration.user.name}
                <span className="block truncate text-xs text-muted-foreground">{registration.user.email}</span>
              </dd>
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{registration.status === "PENDING" ? "Review" : "Decision"}</CardTitle>
            {registration.status === "PENDING" ? (
              <CardDescription>
                Verifying creates the shelter and its road-network node. Connect it in the Route Planner afterwards.
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent>
            {registration.status === "PENDING" ? (
              <ReviewPanel
                registrationId={registration.id}
                code={registration.code}
                imageCount={registration.images.length}
              />
            ) : (
              <div className="space-y-3 text-sm">
                <p>
                  {registration.status === "APPROVED" ? "Verified" : "Rejected"}
                  {registration.reviewedBy ? ` by ${registration.reviewedBy.name}` : ""}
                  {registration.reviewedAt ? (
                    <>
                      {" "}
                      on <DateTime value={registration.reviewedAt} />
                    </>
                  ) : null}
                  .
                </p>
                {registration.reviewNote ? (
                  <p className="text-muted-foreground">Note: {registration.reviewNote}</p>
                ) : null}
                {registration.status === "APPROVED" && registration.user.shelterId ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/shelters/${registration.user.shelterId}`}>Open shelter</Link>
                  </Button>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
          <CardDescription>{registration.images.length} uploaded. Select a photo to open it full size.</CardDescription>
        </CardHeader>
        <CardContent>
          <RegistrationPhotos images={registration.images} label={`Photos of ${registration.code}`} />
        </CardContent>
      </Card>
    </>
  );
};
