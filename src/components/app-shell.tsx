import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bell,
  Clock3,
  HelpCircle,
  LoaderCircle,
  PanelLeft,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { candidateProfile } from "@/data/mockData";
import { getPageMeta, navigationItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const page = getPageMeta(location.pathname);
  const isDesktop = useResponsiveDesktop();
  const initials = useMemo(
    () =>
      candidateProfile.name
        .split(" ")
        .map((item) => item[0])
        .join("")
        .slice(0, 2),
    [],
  );

  if (isDesktop) {
    return (
      <div className="executive-shell">
        <div className="grid min-h-screen grid-cols-[264px_minmax(0,1fr)]">
          <aside className="executive-sidebar">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <div className="executive-brand">ApplyFlow</div>
                <div className="executive-tier">Selective Search OS</div>
              </div>
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ink-300 bg-ink-100 text-ink-700">
                <PanelLeft className="h-4 w-4" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="quiet-card">
                <div className="section-label">Candidate</div>
                <div className="mt-3 text-[16px] font-semibold text-ink-950">{candidateProfile.name}</div>
                <div className="mt-1 text-sm leading-6 text-ink-600">{candidateProfile.title}</div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
                <SidebarStat label="Focus" value="Selective senior roles" />
                <SidebarStat label="Location" value={candidateProfile.location} />
              </div>
            </div>

            <div className="quiet-card mb-8 mt-4">
              <div className="section-label">Workflow Summary</div>
              <div className="mt-4 space-y-3 text-sm leading-6 text-ink-700">
                <div>Imported roles move through review, CV prep, manual apply, and follow-up.</div>
                <div className="rounded-xl border border-ink-300 bg-white px-3 py-3 text-ink-600">
                  Candidate remains editor of record.
                </div>
              </div>
            </div>

            <nav className="space-y-2">
              {navigationItems.map((item) => {
                const active =
                  location.pathname === item.href ||
                  (item.href !== "/" && location.pathname.startsWith(item.href));

                return (
                  <button
                    className={cn(
                      "executive-nav-item",
                      active && "executive-nav-item-active",
                    )}
                    key={item.href}
                    onClick={() => navigate(item.href)}
                    type="button"
                  >
                    <item.icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto space-y-6 pt-10">
              <div className="h-px bg-ink-300/60" />
              <Button className="h-12 w-full rounded-[12px]" variant="secondary">
                <Sparkles className="h-4 w-4" />
                Sync Resume
              </Button>
              <div className="space-y-1">
                <ShellAction icon={<Settings className="h-4 w-4" />} label="Settings" />
                <ShellAction icon={<HelpCircle className="h-4 w-4" />} label="Support" />
              </div>
            </div>
          </aside>

          <div className="flex min-h-screen flex-col">
            <header className="executive-topbar">
              <div className="flex min-w-0 flex-1 items-center gap-5">
                <div className="executive-search max-w-[540px] flex-1">
                  <Search className="mr-3 h-5 w-5 text-[#8ea0b8]" />
                  <input
                    aria-label="Executive search"
                    placeholder={getHeaderSearchPlaceholder(location.pathname)}
                    type="text"
                  />
                </div>
              </div>

              <div className="ml-8 flex items-center gap-5">
              <div className="hidden items-center gap-2 text-sm text-ink-600 lg:flex">
                <LoaderCircle className="h-4 w-4 text-accent-800" />
                Workspace synced
              </div>
                <button className="text-[#183653]" type="button">
                  <Clock3 className="h-5 w-5" />
                </button>
                <button className="relative text-[#183653]" type="button">
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-[#d65548]" />
                </button>
                <div className="h-8 w-px bg-ink-300/70" />
                <Button
                  className="h-12 rounded-[12px] px-6 text-[15px]"
                  onClick={() => navigate(page.quickActionPath)}
                  variant="default"
                >
                  Quick Apply
                </Button>
                <button className="executive-avatar" type="button">
                  {initials}
                </button>
              </div>
            </header>

            <main className="flex-1 px-8 pb-8 pt-7">
              <Outlet />
            </main>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-safe-bottom min-h-screen bg-ink-50 text-ink-950">
      <header className="mobile-topbar">
        <div className="flex items-center gap-3">
          <div className="executive-avatar h-9 w-9 rounded-full text-[11px]">{initials}</div>
          <div>
            <div className="font-display text-[18px] font-bold tracking-[-0.03em] text-ink-950">
              ApplyFlow
            </div>
            <div className="text-xs uppercase tracking-[0.12em] text-ink-600">{page.title}</div>
          </div>
        </div>
        <Bell className="h-5 w-5 text-accent-800" />
      </header>

      <main className="px-4 pb-32 pt-4">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-ink-400/15 bg-white px-3 py-3">
        {navigationItems.map((item) => {
          const active =
            location.pathname === item.href ||
            (item.href !== "/" && location.pathname.startsWith(item.href));

          return (
            <button
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-lg px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors",
                active ? "bg-accent-800/10 text-accent-800" : "text-ink-600",
              )}
              key={item.href}
              onClick={() => navigate(item.href)}
              type="button"
            >
              <item.icon className="h-5 w-5" />
              <span className="truncate">{mobileNavLabel(item.label)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function useResponsiveDesktop() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === "undefined" ? true : window.innerWidth >= 768,
  );

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(media.matches);

    update();
    media.addEventListener("change", update);

    return () => media.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

function ShellAction({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] font-medium text-ink-700 transition-colors hover:bg-ink-100 hover:text-ink-950">
      {icon}
      {label}
    </button>
  );
}

function SidebarStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-ink-300 bg-white px-3 py-3">
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm font-medium text-ink-800">{value}</div>
    </div>
  );
}

function mobileNavLabel(label: string) {
  if (label === "AI CV Studio") {
    return "AI Studio";
  }

  return label;
}

function getHeaderSearchPlaceholder(pathname: string) {
  if (pathname.startsWith("/cv-studio")) {
    return "Search Studio...";
  }

  if (pathname.startsWith("/applications")) {
    return "Search applications, companies, or tasks...";
  }

  if (pathname.startsWith("/insights")) {
    return "Search insights...";
  }

  if (pathname.startsWith("/job-inbox")) {
    return "Search roles, skills, or companies...";
  }

  return "Search opportunities...";
}
