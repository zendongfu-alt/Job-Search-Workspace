import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bell,
  Clock3,
  HelpCircle,
  LoaderCircle,
  Moon,
  PanelLeft,
  Search,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { candidateProfile } from "@/data/mockData";
import { useTheme } from "@/hooks/use-theme";
import { getPageMeta, navigationItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const page = getPageMeta(location.pathname);
  const isDesktop = useResponsiveDesktop();
  const { resolvedTheme, toggleTheme } = useTheme();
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
            <div className="mb-8 flex items-start justify-between gap-4 animate-fade-down">
              <div>
                <div className="executive-brand">ApplyFlow</div>
                <div className="executive-tier">Selective Search OS</div>
              </div>
              <button 
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-all-smooth hover:scale-105 active:scale-95"
                style={{ 
                  background: 'var(--muted)', 
                  borderColor: 'var(--border)',
                  color: 'var(--muted-foreground)'
                }}
                type="button"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 animate-fade-up stagger-1">
              <div className="quiet-card">
                <div className="section-label">Candidate</div>
                <div className="mt-3 text-[16px] font-semibold" style={{ color: 'var(--foreground)' }}>
                  {candidateProfile.name}
                </div>
                <div className="mt-1 text-sm leading-6" style={{ color: 'var(--muted-foreground)' }}>
                  {candidateProfile.title}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
                <SidebarStat label="Focus" value="Selective senior roles" />
                <SidebarStat label="Location" value={candidateProfile.location} />
              </div>
            </div>

            <div className="quiet-card mb-8 mt-4 animate-fade-up stagger-2">
              <div className="section-label">Workflow Summary</div>
              <div className="mt-4 space-y-3 text-sm leading-6" style={{ color: 'var(--muted-foreground)' }}>
                <div>Imported roles move through review, CV prep, manual apply, and follow-up.</div>
                <div 
                  className="rounded-xl px-3 py-3 transition-theme"
                  style={{ 
                    background: 'var(--card)', 
                    border: '1px solid var(--border)',
                    color: 'var(--muted-foreground)'
                  }}
                >
                  Candidate remains editor of record.
                </div>
              </div>
            </div>

            <nav className="space-y-2 animate-fade-up stagger-3">
              {navigationItems.map((item, index) => {
                const active =
                  location.pathname === item.href ||
                  (item.href !== "/" && location.pathname.startsWith(item.href));

                return (
                  <button
                    className={cn(
                      "executive-nav-item group",
                      active && "executive-nav-item-active",
                    )}
                    key={item.href}
                    onClick={() => navigate(item.href)}
                    style={{ animationDelay: `${index * 0.05}s` }}
                    type="button"
                  >
                    <item.icon className={cn(
                      "h-5 w-5 transition-transform-smooth",
                      "group-hover:scale-110"
                    )} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto space-y-6 pt-10 animate-fade-up stagger-4">
              <div className="hairline" />
              <Button className="h-12 w-full rounded-[12px] group" variant="secondary">
                <Sparkles className="h-4 w-4 transition-transform-smooth group-hover:rotate-12" />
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
              <div className="flex min-w-0 flex-1 items-center gap-5 animate-fade-down">
                <div className="executive-search max-w-[540px] flex-1 group focus-within:ring-2 focus-within:ring-accent-500/30">
                  <Search className="mr-3 h-5 w-5 transition-colors" style={{ color: 'var(--muted-foreground)' }} />
                  <input
                    aria-label="Executive search"
                    placeholder={getHeaderSearchPlaceholder(location.pathname)}
                    type="text"
                  />
                </div>
              </div>

              <div className="ml-8 flex items-center gap-5 animate-fade-down">
                <div className="hidden items-center gap-2 text-sm lg:flex" style={{ color: 'var(--muted-foreground)' }}>
                  <LoaderCircle className="h-4 w-4 text-accent-800 animate-spin" style={{ animationDuration: '3s' }} />
                  Workspace synced
                </div>

                {/* Theme Toggle Button */}
                <button 
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg transition-all-smooth hover:scale-105 active:scale-95"
                  onClick={toggleTheme}
                  style={{ 
                    background: 'var(--muted)', 
                    color: 'var(--foreground)' 
                  }}
                  type="button"
                  aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  <Sun className={cn(
                    "h-4 w-4 absolute transition-all duration-300",
                    resolvedTheme === 'dark' ? "opacity-0 rotate-90 scale-0" : "opacity-100 rotate-0 scale-100"
                  )} />
                  <Moon className={cn(
                    "h-4 w-4 absolute transition-all duration-300",
                    resolvedTheme === 'dark' ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-0"
                  )} />
                </button>

                <button 
                  className="transition-transform-smooth hover:scale-110" 
                  style={{ color: 'var(--foreground)' }}
                  type="button"
                >
                  <Clock3 className="h-5 w-5" />
                </button>
                <button 
                  className="relative transition-transform-smooth hover:scale-110" 
                  style={{ color: 'var(--foreground)' }}
                  type="button"
                >
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse-glow" />
                </button>
                <div className="h-8 w-px" style={{ background: 'var(--border)' }} />
                <Button
                  className="h-12 rounded-[12px] px-6 text-[15px] group"
                  onClick={() => navigate(page.quickActionPath)}
                  variant="default"
                >
                  <span className="transition-transform-smooth group-hover:scale-105">Quick Apply</span>
                </Button>
                <button 
                  className="executive-avatar transition-transform-smooth hover:scale-105" 
                  type="button"
                >
                  {initials}
                </button>
              </div>
            </header>

            <main className="flex-1 px-8 pb-8 pt-7">
              <div className="animate-fade-up">
                <Outlet />
              </div>
            </main>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-safe-bottom min-h-screen transition-theme" style={{ background: 'var(--background)', color: 'var(--foreground)' }}>
      <header className="mobile-topbar">
        <div className="flex items-center gap-3 animate-fade-down">
          <div className="executive-avatar h-9 w-9 rounded-full text-[11px]">{initials}</div>
          <div>
            <div className="font-display text-[18px] font-bold tracking-[-0.03em]" style={{ color: 'var(--foreground)' }}>
              ApplyFlow
            </div>
            <div className="text-xs uppercase tracking-[0.12em]" style={{ color: 'var(--muted-foreground)' }}>
              {page.title}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Mobile Theme Toggle */}
          <button 
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-all-smooth"
            onClick={toggleTheme}
            style={{ background: 'var(--card)', color: 'var(--foreground)' }}
            type="button"
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Bell className="h-5 w-5 text-accent-800" />
        </div>
      </header>

      <main className="px-4 pb-32 pt-4">
        <div className="animate-fade-up">
          <Outlet />
        </div>
      </main>

      <nav 
        className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around px-3 py-3 backdrop-blur-xl transition-theme"
        style={{ 
          background: 'var(--topbar-bg)', 
          borderTop: '1px solid var(--border)' 
        }}
      >
        {navigationItems.map((item, index) => {
          const active =
            location.pathname === item.href ||
            (item.href !== "/" && location.pathname.startsWith(item.href));

          return (
            <button
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-lg px-3 py-2 text-[10px] font-medium uppercase tracking-[0.12em] transition-all-smooth",
                active 
                  ? "bg-accent-800/10 text-accent-800 scale-105" 
                  : "hover:scale-105"
              )}
              key={item.href}
              onClick={() => navigate(item.href)}
              style={{ 
                color: active ? undefined : 'var(--muted-foreground)',
                animationDelay: `${index * 0.05}s`
              }}
              type="button"
            >
              <item.icon className={cn(
                "h-5 w-5 transition-transform-smooth",
                active && "animate-scale-in"
              )} />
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
    <button 
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] font-medium transition-all-smooth hover:scale-[1.02] active:scale-[0.98]"
      style={{ color: 'var(--muted-foreground)' }}
    >
      <span className="transition-transform-smooth group-hover:scale-110">{icon}</span>
      {label}
    </button>
  );
}

function SidebarStat({ label, value }: { label: string; value: string }) {
  return (
    <div 
      className="rounded-xl px-3 py-3 transition-theme hover-lift"
      style={{ 
        background: 'var(--card)', 
        border: '1px solid var(--border)' 
      }}
    >
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm font-medium" style={{ color: 'var(--foreground)' }}>{value}</div>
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
