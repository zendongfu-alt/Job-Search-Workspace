import { Suspense, lazy, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/app-shell";

const DashboardPage = lazy(() =>
  import("@/pages/dashboard-page").then((module) => ({
    default: module.DashboardPage,
  })),
);
const JobInboxPage = lazy(() =>
  import("@/pages/job-inbox-page").then((module) => ({
    default: module.JobInboxPage,
  })),
);
const JobDetailPage = lazy(() =>
  import("@/pages/job-detail-page").then((module) => ({
    default: module.JobDetailPage,
  })),
);
const CvStudioPage = lazy(() =>
  import("@/pages/cv-studio-page").then((module) => ({
    default: module.CvStudioPage,
  })),
);
const JobMaterialsPage = lazy(() =>
  import("@/pages/job-materials-page").then((module) => ({
    default: module.JobMaterialsPage,
  })),
);
const ApplicationsPage = lazy(() =>
  import("@/pages/applications-page").then((module) => ({
    default: module.ApplicationsPage,
  })),
);
const InsightsPage = lazy(() =>
  import("@/pages/insights-page").then((module) => ({
    default: module.InsightsPage,
  })),
);

function RouteFrame({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <RouteSkeleton />
      }
    >
      {children}
    </Suspense>
  );
}

function RouteSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <section className="surface-hero p-6 md:p-7">
        <div className="h-4 w-28 rounded-full bg-ink-200" />
        <div className="mt-4 h-10 max-w-[380px] rounded-[18px] bg-ink-200" />
        <div className="mt-3 h-4 max-w-[620px] rounded-full bg-ink-100" />
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div className="rounded-[24px] border border-ink-200/70 bg-white/75 p-4" key={item}>
              <div className="h-4 w-24 rounded-full bg-ink-100" />
              <div className="mt-3 h-7 w-40 rounded-[14px] bg-ink-200" />
              <div className="mt-3 h-4 w-full rounded-full bg-ink-100" />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_360px]">
        <div className="surface p-6 md:p-7">
          <div className="h-4 w-28 rounded-full bg-ink-100" />
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div className="rounded-[22px] border border-ink-200/70 bg-ink-50/75 p-5" key={item}>
                <div className="h-4 w-24 rounded-full bg-ink-100" />
                <div className="mt-4 h-7 w-44 rounded-[14px] bg-ink-200" />
                <div className="mt-4 h-4 w-full rounded-full bg-ink-100" />
                <div className="mt-2 h-4 w-5/6 rounded-full bg-ink-100" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          {[0, 1].map((item) => (
            <div className="surface p-6" key={item}>
              <div className="h-4 w-24 rounded-full bg-ink-100" />
              <div className="mt-4 h-8 w-40 rounded-[14px] bg-ink-200" />
              <div className="mt-4 space-y-3">
                <div className="h-4 w-full rounded-full bg-ink-100" />
                <div className="h-4 w-4/5 rounded-full bg-ink-100" />
                <div className="h-4 w-2/3 rounded-full bg-ink-100" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route element={<RouteFrame><DashboardPage /></RouteFrame>} path="/" />
        <Route element={<RouteFrame><JobInboxPage /></RouteFrame>} path="/job-inbox" />
        <Route element={<RouteFrame><JobDetailPage /></RouteFrame>} path="/jobs/:jobId" />
        <Route element={<RouteFrame><JobMaterialsPage /></RouteFrame>} path="/jobs/:jobId/materials/:workspaceKey" />
        <Route element={<RouteFrame><CvStudioPage /></RouteFrame>} path="/cv-studio" />
        <Route element={<RouteFrame><ApplicationsPage /></RouteFrame>} path="/applications" />
        <Route element={<RouteFrame><InsightsPage /></RouteFrame>} path="/insights" />
      </Route>
      <Route element={<Navigate replace to="/" />} path="*" />
    </Routes>
  );
}
