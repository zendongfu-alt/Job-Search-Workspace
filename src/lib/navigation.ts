import {
  ArrowUpRight,
  BriefcaseBusiness,
  FilePenLine,
  Import,
  Inbox,
  LayoutDashboard,
  LineChart,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type PageMeta = {
  title: string;
  description: string;
  quickActionLabel: string;
  quickActionIcon: LucideIcon;
  quickActionPath: string;
};

export const navigationItems: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/job-inbox", label: "Job Inbox", icon: Inbox },
  { href: "/cv-studio", label: "AI CV Studio", icon: FilePenLine },
  { href: "/applications", label: "Applications", icon: BriefcaseBusiness },
  { href: "/insights", label: "Insights", icon: LineChart },
];

export function getPageMeta(pathname: string): PageMeta {
  if (pathname.startsWith("/jobs/") && pathname.includes("/materials/")) {
    return {
      title: "Job Materials",
      description:
        "Prepare role-specific application materials beyond the CV, including cover letters, form-prep answers, and outreach drafts.",
      quickActionLabel: "Open Job Detail",
      quickActionIcon: Sparkles,
      quickActionPath: "/job-inbox",
    };
  }

  if (pathname.startsWith("/job-inbox")) {
    return {
      title: "Job Inbox",
      description:
        "Review imported opportunities, assess fit, and queue the roles worth tailoring for.",
      quickActionLabel: "Import Jobs",
      quickActionIcon: Import,
      quickActionPath: "/job-inbox",
    };
  }

  if (pathname.startsWith("/jobs/")) {
    return {
      title: "Job Detail",
      description:
        "Read the brief, verify fit, and decide whether this role deserves a custom application.",
      quickActionLabel: "Tailor CV",
      quickActionIcon: Sparkles,
      quickActionPath: "/cv-studio",
    };
  }

  if (pathname.startsWith("/cv-studio")) {
    return {
      title: "AI CV Studio",
      description:
        "Move from role context, to AI collaboration, to a candidate-controlled working draft.",
      quickActionLabel: "Save Draft",
      quickActionIcon: Sparkles,
      quickActionPath: "/cv-studio",
    };
  }

  if (pathname.startsWith("/applications")) {
    return {
      title: "Applications",
      description:
        "Track live applications, interview momentum, and the paperwork behind each submission.",
      quickActionLabel: "Update Status",
      quickActionIcon: ArrowUpRight,
      quickActionPath: "/applications",
    };
  }

  if (pathname.startsWith("/insights")) {
    return {
      title: "Insights",
      description:
        "A lightweight view of job search patterns, source quality, and application mix over time.",
      quickActionLabel: "Review Trends",
      quickActionIcon: LineChart,
      quickActionPath: "/insights",
    };
  }

  return {
    title: "Dashboard",
    description:
      "Your working overview for sourcing, shortlisting, tailoring, and sending thoughtful applications.",
    quickActionLabel: "Review Queue",
    quickActionIcon: Sparkles,
    quickActionPath: "/job-inbox",
  };
}
