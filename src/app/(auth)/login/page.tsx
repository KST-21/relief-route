import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { HOME_BY_ROLE } from "@/lib/auth/access";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

const LoginPage = () => {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full max-w-sm rounded-xl" />}>
      <LoginContent />
    </Suspense>
  );
};

export default LoginPage;

const LoginContent = async () => {
  const user = await getSessionUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);
  return <LoginForm />;
};
