"use client";

import * as React from "react";
import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer relative inline-flex h-12 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-transparent outline-none transition-transform duration-150 before:absolute before:h-7 before:w-12 before:rounded-full before:border before:border-hairline before:bg-tab-track before:transition-colors focus-visible:ring-2 focus-visible:ring-ink/15 active:scale-[.98] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:before:border-ink data-[state=checked]:before:bg-ink",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none relative z-10 block size-6 rounded-full bg-surface shadow-[0_1px_2px_rgba(20,19,15,0.16)] transition-transform data-[state=checked]:translate-x-2.5 data-[state=unchecked]:-translate-x-2.5"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
