import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Dot, ExternalLink, Filter, Mail, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImportConfidenceBadge, JobStageBadge } from "@/components/shared/badges";
import { EmailOriginCard } from "@/features/email-import/components/email-origin-card";
import { useEmailImport } from "@/features/email-import/hooks/use-email-import";
import {
  getImportConfidence,
  getImportConfidenceActionGuidance,
  getJobConfidenceNarrative,
  getJobsNeedingReview,
  getWorkflowReadyJobs,
  isRoleReviewRequired,
} from "@/features/email-import/workflow";
import {
  getJobDisplayStage,
  getStageSupportCopy,
} from "@/features/jobs/stage-display";
import { useWorkspace } from "@/features/workspace/use-workspace";
import { formatRelativeFreshness, percent } from "@/lib/format";
import type { Job, JobSource } from "@/types";

export function JobInboxPage() {
  const {
    account,
    connectGmail,
    getImportedEmailForJob,
    importedEmails,
    markJobReviewed,
    requiresConfiguration,
    syncGmail,
    syncing,
  } = useEmailImport();
  const { getApplicationsForJob, getJobAnalysis, jobs } = useWorkspace();
  const [selectedJobId, setSelectedJobId] = useState<string>(jobs[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | JobSource>("all");

  const filteredJobs = useMemo(() => {
    const search = query.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesSearch = search
        ? [job.title, job.company, job.location, job.summary, job.source].join(" ").toLowerCase().includes(search)
        : true;
      const matchesSource = sourceFilter === "all" ? true : job.source === sourceFilter;
      return matchesSearch && matchesSource;
    });
  }, [jobs, query, sourceFilter]);

  const needsReview = getJobsNeedingReview(filteredJobs, getImportedEmailForJob);
  const workflowReady = getWorkflowReadyJobs(filteredJobs, getImportedEmailForJob);
  const activeDrafts = filteredJobs.filter((job) => job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready");
  const orderedJobs = [...needsReview, ...workflowReady, ...activeDrafts];
  const selectedJob =
    orderedJobs.find((job) => job.id === selectedJobId) ?? orderedJobs[0] ?? filteredJobs[0] ?? null;

  if (!selectedJob) {
    return (
      <div className="hero-card">
        <div className="section-label">Decision Desk</div>
        <h1 className="page-title mt-3">No roles match the current filters.</h1>
      </div>
    );
  }

  const selectedEmail = getImportedEmailForJob(selectedJob);
  const confidence = getImportConfidence(selectedJob, selectedEmail);
  const needsRoleReview = isRoleReviewRequired(selectedJob, selectedEmail);
  const analysis = getJobAnalysis(selectedJob);
  const displayStage = getJobDisplayStage(
    selectedJob,
    selectedEmail,
    getApplicationsForJob(selectedJob.id),
  );
  const primaryCta = needsRoleReview ? "Review Role" : "Start CV Prep";

  return (
    <div className="page-grid xl:grid-cols-[minmax(320px,0.72fr)_minmax(0,1.28fr)]">
      <section className="page-main">
        <div className="page-strip">
          <div className="page-strip-hero">
            <div className="section-label">Decision Desk</div>
            <h1 className="page-title">Review imported jobs and route the right ones forward.</h1>
            <p className="text-sm leading-7 text-ink-600 md:text-[15px] md:leading-8">
              Decide whether a job is worth the effort before you open deeper CV and materials work.
            </p>
          </div>
          <div className="context-strip lg:max-w-[360px]">
            <div className="section-label">Inbox Hero</div>
            <div className="mt-3 flex items-center justify-between gap-4">
              <div className="text-sm leading-6 text-ink-700">
                {needsReview.length} need review, {workflowReady.length} are ready for prep.
              </div>
              {account ? (
                <Button onClick={() => void syncGmail()} size="sm" variant="outline">
                  {syncing ? "Syncing..." : "Sync"}
                </Button>
              ) : (
                <Button
                  disabled={requiresConfiguration}
                  onClick={() => void connectGmail()}
                  size="sm"
                  variant="secondary"
                >
                  Connect Gmail
                </Button>
              )}
            </div>
          </div>
        </div>

        <section className="support-card">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 items-center gap-3">
              <div className="executive-search max-w-[420px] flex-1">
                <Search className="mr-3 h-4 w-4 text-ink-500" />
                <Input
                  className="h-auto border-none bg-transparent px-0 py-0 shadow-none focus-visible:ring-0"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search review queue"
                  value={query}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-ink-100 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                <Filter className="h-3.5 w-3.5" />
                Filter
              </span>
              {(["all", "Gmail Import", "LinkedIn", "Indeed", "eFinancialCareers"] as const).map((item) => (
                <button
                  className={`rounded-full px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] ${
                    sourceFilter === item ? "bg-accent-800 text-white" : "bg-ink-100 text-ink-600"
                  }`}
                  key={item}
                  onClick={() => setSourceFilter(item)}
                  type="button"
                >
                  {item === "all" ? "All sources" : item}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(320px,0.7fr)_minmax(0,1.3fr)]">
          <div className="support-card">
            <div className="section-label">Review Queue</div>
            <div className="mt-5 space-y-5">
              <QueueGroup
                jobs={needsReview}
                label="Needs Review"
                onSelect={setSelectedJobId}
                selectedJobId={selectedJob.id}
              />
              <QueueGroup
                jobs={workflowReady}
                label="Worth Applying"
                onSelect={setSelectedJobId}
                selectedJobId={selectedJob.id}
              />
              <QueueGroup
                jobs={activeDrafts}
                label="CV In Progress"
                onSelect={setSelectedJobId}
                selectedJobId={selectedJob.id}
              />
            </div>
          </div>

          <div className="hero-card">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <JobStageBadge stage={displayStage} />
                  {selectedJob.source === "Gmail Import" ? <ImportConfidenceBadge confidence={confidence} /> : null}
                  <div className="rounded-full bg-accent-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800">
                    {percent(selectedJob.matchScore)} match
                  </div>
                </div>
                <div>
                  <div className="section-label">Worth applying decision</div>
                  <h2 className="mt-3 font-display text-[32px] font-extrabold leading-[0.98] tracking-[-0.06em] text-ink-950">
                    {selectedJob.title}
                  </h2>
                  <div className="mt-3 text-[15px] text-ink-600">
                    {selectedJob.company} / {selectedJob.location} / {selectedJob.source}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:w-[320px]">
                <StatChip label="Why surfaced" value={selectedJob.surfacedReason} />
                <StatChip label="Next move" value={selectedJob.recommendedNextAction} />
              </div>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              <DecisionCard label="Worth applying verdict" value={analysis.recommendationLabel} tone="accent" />
              <DecisionCard label="Fit summary" value={analysis.comparisonSummary} />
              <DecisionCard
                label="Key risk"
                tone="warning"
                value={selectedJob.riskNotes[0] ?? getImportConfidenceActionGuidance(confidence)}
              />
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="stage-matrix-card">
                <div className="section-label">Missing materials</div>
                <div className="mt-3 space-y-3 text-sm leading-6 text-ink-700">
                  <div>{needsRoleReview ? "Role still needs review before preparation." : "CV preparation is the next material step."}</div>
                  <div>{selectedJob.riskNotes[0] ?? "No major material blocker is visible."}</div>
                </div>
              </div>
              <div className="stage-matrix-card">
                <div className="section-label">Why this role surfaced</div>
                <div className="mt-3 text-sm leading-6 text-ink-700">{selectedJob.strongestFitSignal}</div>
                <div className="mt-3 text-sm leading-6 text-ink-600">{getStageSupportCopy(displayStage)}</div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {needsRoleReview ? (
                <Button onClick={() => void markJobReviewed(selectedJob.id)} variant="secondary">
                  {primaryCta}
                </Button>
              ) : (
                <Button asChild variant="secondary">
                  <Link to={`/cv-studio?job=${selectedJob.id}&tab=role-context`}>{primaryCta}</Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link to={`/jobs/${selectedJob.id}`}>Open Job</Link>
              </Button>
              <Button asChild variant="outline">
                <a href={selectedJob.originalUrl} rel="noreferrer" target="_blank">
                  Open Original Listing
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </section>
      </section>

      <aside className="page-rail">
        <div className="support-card">
          <div className="section-label">Queue Health</div>
          <div className="mt-5 grid gap-4">
            <MetricTile label="Imported emails" value={`${importedEmails.length}`} />
            <MetricTile label="Needs review" value={`${needsReview.length}`} />
            <MetricTile label="Worth applying" value={`${workflowReady.length}`} />
          </div>
        </div>

        {selectedEmail ? (
          <EmailOriginCard confidence={confidence} email={selectedEmail} title="Source Context" />
        ) : (
          <div className="support-card">
            <div className="section-label">Source Context</div>
            <div className="mt-4 flex items-start gap-3 text-sm leading-6 text-ink-700">
              <Mail className="mt-0.5 h-4 w-4 text-ink-500" />
              <span>{getJobConfidenceNarrative(selectedJob, selectedEmail)}</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function QueueGroup({
  jobs,
  label,
  onSelect,
  selectedJobId,
}: {
  jobs: Job[];
  label: string;
  onSelect: (jobId: string) => void;
  selectedJobId: string;
}) {
  if (jobs.length === 0) return null;

  return (
    <div>
      <div className="section-label">{label}</div>
      <div className="mt-3 space-y-3">
        {jobs.map((job) => (
          <button
            className={`block w-full rounded-[22px] border px-4 py-4 text-left transition-colors ${
              selectedJobId === job.id
                ? "border-accent-300 bg-accent-100/36"
                : "border-ink-200/80 bg-white hover:bg-ink-50/82"
            }`}
            key={job.id}
            onClick={() => onSelect(job.id)}
            type="button"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[17px] font-semibold leading-7 text-ink-950">{job.title}</div>
                <div className="mt-1 text-sm text-ink-600">{job.company}</div>
              </div>
              <div className="text-sm font-semibold text-accent-800">{percent(job.matchScore)}</div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-ink-500">
              <Dot className="h-4 w-4" />
              <span>{formatRelativeFreshness(job.importedAt)}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function DecisionCard({
  label,
  tone = "default",
  value,
}: {
  label: string;
  tone?: "default" | "accent" | "warning";
  value: string;
}) {
  const toneClass =
    tone === "accent"
      ? "border-accent-200/70 bg-accent-100/36"
      : tone === "warning"
        ? "border-amber-200/80 bg-amber-100/75"
        : "border-ink-200/80 bg-ink-50/76";

  return (
    <div className={`stage-matrix-card ${toneClass}`}>
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] bg-ink-50/76 px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-ink-50/82 px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-2 font-display text-[28px] font-semibold tracking-[-0.05em] text-ink-950">{value}</div>
    </div>
  );
}
