import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, ...props }, ref) => {
    return (
      <input
        className={cn(
          [
            "flex h-11 w-full rounded-lg px-4 text-sm shadow-none outline-none",
            "transition-all duration-200",
            "placeholder:text-ink-500 dark:placeholder:text-ink-400",
            "focus:ring-2 focus:ring-accent-500/30 focus:ring-offset-2",
            // Light mode
            "border-ink-300 bg-white text-ink-900",
            "focus:border-accent-500/55 focus:bg-white",
            // Dark mode
            "dark:border-ink-400 dark:bg-ink-100/5 dark:text-ink-100",
            "dark:focus:border-accent-500/55 dark:focus:bg-ink-100/10",
            "dark:focus:ring-offset-ink-950",
          ].join(" "),
          "border",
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
