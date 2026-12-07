"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const subscribe = () => () => {};

export const ThemeSettings = () => {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known on the client.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  return (
    <RadioGroup
      value={mounted ? (theme ?? "system") : undefined}
      onValueChange={setTheme}
      className="grid max-w-md grid-cols-3 gap-2"
      aria-label="Theme"
    >
      {OPTIONS.map((option) => (
        <Label
          key={option.value}
          htmlFor={`theme-${option.value}`}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
        >
          <option.icon className="size-5" aria-hidden />
          {option.label}
          <RadioGroupItem id={`theme-${option.value}`} value={option.value} className="sr-only" />
        </Label>
      ))}
    </RadioGroup>
  );
};
