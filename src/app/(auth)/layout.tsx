import Link from "next/link";
import { Truck } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <header className="flex h-14 items-center justify-between px-4 md:px-6">
        <Link href="/login" className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Truck className="size-4" aria-hidden />
          </span>
          ReliefRoute
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-8 md:py-16">{children}</main>
    </div>
  );
};

export default AuthLayout;
