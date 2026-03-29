import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold",
    "transition-all duration-200",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/40 focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-50",
    "active:scale-[0.98]",
  ].join(" "),
  {
    variants: {
      variant: {
        default: [
          "px-4 py-2.5 text-white",
          "bg-ink-950 hover:bg-ink-900",
          "dark:bg-white dark:text-ink-950 dark:hover:bg-ink-100",
          "shadow-sm hover:shadow-md",
        ].join(" "),
        secondary: [
          "px-4 py-2.5 text-white",
          "bg-accent-800 hover:bg-accent-700",
          "shadow-sm hover:shadow-md hover:shadow-accent-500/20",
          "glow-accent",
        ].join(" "),
        outline: [
          "px-4 py-2.5",
          "border bg-transparent",
          "hover:bg-ink-100 dark:hover:bg-ink-100/10",
          "border-ink-300 dark:border-ink-400",
          "text-ink-950 dark:text-ink-100",
        ].join(" "),
        ghost: [
          "px-3 py-2",
          "text-ink-700 dark:text-ink-300",
          "hover:bg-ink-100 dark:hover:bg-ink-100/10",
          "hover:text-ink-950 dark:hover:text-ink-50",
        ].join(" "),
        subtle: [
          "px-4 py-2.5",
          "bg-ink-100 dark:bg-ink-100/10",
          "text-ink-800 dark:text-ink-200",
          "hover:bg-ink-200 dark:hover:bg-ink-100/20",
        ].join(" "),
        destructive: [
          "px-4 py-2.5 text-white",
          "bg-rose-600 hover:bg-rose-700",
          "shadow-sm hover:shadow-md hover:shadow-rose-500/20",
        ].join(" "),
      },
      size: {
        default: "h-10",
        sm: "h-9 px-3 text-[13px]",
        lg: "h-11 px-5 text-[15px]",
        xl: "h-12 px-6 text-[15px]",
        icon: "h-10 w-10 rounded-md p-0",
      },
      animation: {
        none: "",
        hover: "hover:scale-[1.02] hover:-translate-y-0.5",
        pulse: "animate-pulse-glow",
        bounce: "hover:animate-float",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      animation: "none",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, animation, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, animation, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
