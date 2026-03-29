import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, ...props }, ref) => {
    return (
        <input
          className={cn(
          "flex h-11 w-full rounded-lg border border-ink-300 bg-white px-4 text-sm text-ink-900 shadow-none outline-none transition-colors placeholder:text-ink-500 focus:border-accent-500/55 focus:bg-white",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
