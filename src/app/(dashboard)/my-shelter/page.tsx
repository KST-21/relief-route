import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Clock, ShieldX, Tent } from "lucide-react";
import { ShelterRegistrationForm } from "@/components/auth/shelter-registration-form";
import { PageHeader } from "@/components/layout/page-header";
import { RegistrationPhotos } from "@/components/registrations/registration-photos";
import { RegistrationStatusBadge, UrgencyBadge } from "@/components/shared/badges";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import { RequestsEditor } from "@/components/shelters/requests-editor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageUser } from "@/lib/auth/access";
import { formatNumber } from "@/lib/utils/format";
import { listDepotOptions } from "@/services/account.service";
import { listResourceOptions } from "@/services/inventory.service";
import { getRegistrationForUser } from "@/services/registration.service";
import { getChiefShelter } from "@/services/shelter.service";
import Loading from "../loading";

export const metadata: Metadata = { title: "My Shelter" };

const MyShelterPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <MyShelterContent />
    </Suspense>
  );
};

export default MyShelterPage;

const MyShelterContent = async () => {
  await connection(); // read live data at request time
  const user = await requirePageUser(["SHELTER_CHIEF"]);
  const shelter = user.shelterId ? await getChiefShelter(user.shelterId) : null;

  if (shelter) {
    // Resource names and units only: chiefs never receive depot stock levels.
    const resources = await listResourceOptions(shelter.depotId);
    const current = Object.fromEntries(shelter.requests.map((request) => [request.resourceId, request.quantity]));
    return (
      <>
        <PageHeader
          title={`${shelter.code} · ${shelter.name}`}
          description={<>Supplied by {shelter.depot.name}</>}
          actions={<RegistrationStatusBadge status="APPROVED" />}
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Shelter profile</CardTitle>
              <CardDescription>Contact your depot officer to change these details.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Shelter ID</dt>
                <dd className="font-medium">{shelter.code}</dd>
                <dt className="text-muted-foreground">Population</dt>
                <dd className="tabular-nums">{formatNumber(shelter.population)}</dd>
                <dt className="text-muted-foreground">Urgency</dt>
                <dd>
                  <UrgencyBadge urgency={shelter.urgency} />
                </dd>
                <dt className="text-muted-foreground">Registered</dt>
                <dd>
                  <DateTime value={shelter.registeredAt} />
                </dd>
              </dl>
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Supply requests</CardTitle>
              <CardDescription>
                How much of each supply your shelter still needs. The depot reduces these as it sends supplies.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RequestsEditor shelterId={shelter.id} resources={resources} current={current} showStock={false} />
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  const registration = await getRegistrationForUser(user.id);
  if (!registration) {
    return (
      <>
        <PageHeader title="My Shelter" />
        <EmptyState
          icon={Tent}
          title="No shelter linked to this account"
          description="Your depot officer can link your account to a shelter. Contact them for help."
        />
      </>
    );
  }

  const header = (
    <PageHeader
      title={`${registration.code} · ${registration.name}`}
      description={<>Registration sent to {registration.depot.name}</>}
      actions={<RegistrationStatusBadge status={registration.status} />}
    />
  );

  if (registration.status === "APPROVED") {
    // Approved earlier, but the depot has since removed the shelter.
    return (
      <>
        {header}
        <EmptyState
          icon={Tent}
          title="Your shelter is no longer registered"
          description="The depot has removed this shelter. Contact your depot officer to register it again."
        />
      </>
    );
  }

  if (registration.status === "REJECTED") {
    const depots = await listDepotOptions();
    return (
      <>
        {header}
        <Alert variant="destructive">
          <ShieldX />
          <AlertTitle>Your registration was not verified</AlertTitle>
          <AlertDescription>
            <p>{registration.reviewNote ?? "The depot officer did not give a reason."}</p>
            <p>Correct the details below and upload new photos to send it for review again.</p>
          </AlertDescription>
        </Alert>
        <Card>
          <CardHeader>
            <CardTitle>Update and resubmit</CardTitle>
          </CardHeader>
          <CardContent>
            <ShelterRegistrationForm
              depots={depots}
              mode="resubmit"
              defaults={{
                depotId: registration.depotId,
                code: registration.code,
                name: registration.name,
                population: registration.population,
                urgency: registration.urgency,
              }}
            />
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      {header}
      <Alert>
        <Clock />
        <AlertTitle>Waiting for verification</AlertTitle>
        <AlertDescription>
          The depot officer is reviewing your photos. You can request supplies once your shelter is verified.
        </AlertDescription>
      </Alert>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Submitted details</CardTitle>
            <CardDescription>
              Sent <DateTime value={registration.submittedAt} />
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Shelter ID</dt>
              <dd className="font-medium">{registration.code}</dd>
              <dt className="text-muted-foreground">Population</dt>
              <dd className="tabular-nums">{formatNumber(registration.population)}</dd>
              <dt className="text-muted-foreground">Urgency</dt>
              <dd>
                <UrgencyBadge urgency={registration.urgency} />
              </dd>
            </dl>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Photos</CardTitle>
            <CardDescription>{registration.images.length} uploaded</CardDescription>
          </CardHeader>
          <CardContent>
            <RegistrationPhotos images={registration.images} label="Your shelter photos" />
          </CardContent>
        </Card>
      </div>
    </>
  );
};
