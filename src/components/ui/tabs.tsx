import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root className={cn(className)} {...props} />;
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        [
          "inline-flex h-12 items-center rounded-[20px] p-1",
          "border shadow-[0_8px_18px_rgba(47,58,92,0.04)]",
          "transition-all duration-200",
          // Light mode
          "border-ink-200 bg-white/84",
          // Dark mode
          "dark:border-ink-300 dark:bg-ink-100/50 dark:shadow-none",
        ].join(" "),
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        [
          "inline-flex items-center rounded-[16px] px-4 py-2 text-sm font-medium",
          "transition-all duration-200",
          "hover:scale-[1.02] active:scale-[0.98]",
          // Default state
          "text-ink-600 dark:text-ink-400",
          "hover:text-ink-800 dark:hover:text-ink-200",
          // Active state
          "data-[state=active]:bg-accent-600 data-[state=active]:text-white",
          "data-[state=active]:shadow-sm data-[state=active]:shadow-accent-500/20",
          // Focus
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/40",
        ].join(" "),
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn(
        "animate-fade-up",
        "focus-visible:outline-none",
        className
      )}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
