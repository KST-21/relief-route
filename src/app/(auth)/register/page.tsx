import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ShelterRegistrationForm } from "@/components/auth/shelter-registration-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { HOME_BY_ROLE } from "@/lib/auth/access";
import { getSessionUser } from "@/lib/auth/session";
import { listDepotOptions } from "@/services/account.service";

export const metadata: Metadata = { title: "Register your shelter" };

const RegisterPage = () => {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Register your shelter</CardTitle>
        <CardDescription>
          Create a shelter chief account. Once the depot officer has verified your shelter from its photos, you can
          request supplies.{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Already registered? Sign in
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-lg" />}>
          <RegisterContent />
        </Suspense>
      </CardContent>
    </Card>
  );
};

export default RegisterPage;

const RegisterContent = async () => {
  const user = await getSessionUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);
  const depots = await listDepotOptions();
  if (depots.length === 0) {
    return <p className="text-sm text-muted-foreground">No depots are accepting registrations yet. Please try again later.</p>;
  }
  return <ShelterRegistrationForm depots={depots} mode="register" />;
};
