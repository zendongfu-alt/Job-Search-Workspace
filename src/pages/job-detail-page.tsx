import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportConfidenceBadge, JobStageBadge } from "@/components/shared/badges";
import { EmailOriginCard } from "@/features/email-import/components/email-origin-card";
import { useEmailImport } from "@/features/email-import/hooks/use-email-import";
import {
  getImportConfidence,
  getImportConfidenceActionGuidance,
  getJobConfidenceNarrative,
  isRoleReviewRequired,
} from "@/features/email-import/workflow";
import {
  getJobDisplayStage,
  getStageSupportCopy,
} from "@/features/jobs/stage-display";
import {
  buildJobOrchestrationSnapshot,
  getWorkspaceStatusLabel,
} from "@/features/workspace/job-orchestration";
import { useWorkspace } from "@/features/workspace/use-workspace";
import { formatDate, percent } from "@/lib/format";
import type { JobMaterialDraft } from "@/types";

export function JobDetailPage() {
  const { jobId } = useParams();
  const { allJobs, getImportedEmailForJob, markJobReviewed } = useEmailImport();
  const {
    applyToJob,
    getApplicationsForJob,
    getJobAnalysis,
    getMaterialDraft,
    getRelatedVersion,
    jobs,
  } = useWorkspace();

  const job = useMemo(
    () => jobs.find((item) => item.id === jobId) ?? jobs[0] ?? allJobs[0],
    [allJobs, jobId, jobs],
  );
  const importedEmail = getImportedEmailForJob(job);
  const confidence = getImportConfidence(job, importedEmail);
  const needsReview = isRoleReviewRequired(job, importedEmail);
  const analysis = getJobAnalysis(job);
  const relatedVersion = getRelatedVersion(job);
  const applications = getApplicationsForJob(job.id);
  const latestApplication = applications[0] ?? null;
  const materialDrafts = [
    getMaterialDraft(job.id, "cover_letter"),
    getMaterialDraft(job.id, "form_prep"),
    getMaterialDraft(job.id, "outreach"),
  ].filter((draft): draft is JobMaterialDraft => draft !== null);
  const orchestration = buildJobOrchestrationSnapshot(
    job,
    analysis,
    relatedVersion,
    applications,
    materialDrafts,
    needsReview,
  );
  const displayStage = getJobDisplayStage(job, importedEmail, applications);
  const nextAction = needsReview
    ? "Review the role before you open any deeper materials work."
    : latestApplication?.nextAction ?? orchestration.recommendedNextStep;

  return (
    <div className="page-grid">
      <section className="page-main">
        <section className="hero-card">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <JobStageBadge stage={displayStage} />
                {job.source === "Gmail Import" ? <ImportConfidenceBadge confidence={confidence} /> : null}
                <div className="rounded-full bg-accent-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800">
                  {percent(job.matchScore)} match
                </div>
              </div>
              <div>
                <div className="section-label">Job Orchestrator</div>
                <h1 className="mt-3 font-display text-[34px] font-extrabold leading-[0.98] tracking-[-0.06em] text-ink-950 md:text-[42px]">
                  {job.title}
                </h1>
                <div className="mt-3 text-[15px] text-ink-600">
                  {job.company} / {job.location} / {job.source}
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-3">
                <ContextBox label="Worth applying summary" value={analysis.recommendationLabel} tone="accent" />
                <ContextBox label="Source" value={job.source} />
                <ContextBox label="Next action" value={nextAction} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:w-[340px]">
              <ActionTile label="Source" value={job.source} />
              <ActionTile label="Posted" value={formatDate(job.postedDate)} />
              <ActionTile label="Why surfaced" value={job.surfacedReason} />
              <ActionTile label="Strongest fit" value={job.strongestFitSignal} />
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="support-card">
            <div className="section-label">Job Spec Summary</div>
            <div className="mt-4 text-sm leading-7 text-ink-700">{job.summary}</div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <ListCard items={job.responsibilities.slice(0, 4)} title="Key responsibilities" />
              <ListCard items={job.requiredSkills.slice(0, 4)} title="Required skills" />
            </div>
          </div>

          <div className="support-card">
            <div className="section-label">Decision Analysis</div>
            <div className="mt-4 grid gap-4">
              <DecisionPanel label="Fit summary" value={analysis.comparisonSummary} />
              <DecisionPanel
                label="Risks / gaps"
                tone="warning"
                value={job.riskNotes[0] ?? getImportConfidenceActionGuidance(confidence)}
              />
              <DecisionPanel label="Notes" value={job.notes[0] ?? "No working note has been added yet."} />
            </div>
          </div>
        </section>

        <section className="support-card">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="section-label">Materials Status Matrix</div>
              <h2 className="mt-2 font-display text-[26px] font-semibold tracking-[-0.04em] text-ink-950">
                Everything attached to this job
              </h2>
            </div>
            {relatedVersion ? (
              <div className="rounded-full bg-ink-100 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                Active CV: {relatedVersion.name}
              </div>
            ) : null}
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {orchestration.workspaces
              .filter((workspace) => ["cv", "cover_letter", "form_prep", "outreach"].includes(workspace.key))
              .map((workspace) => (
                <div className="stage-matrix-card" key={workspace.key}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="section-label">{workspace.label}</div>
                      <div className="mt-2 font-medium text-ink-950">{getWorkspaceStatusLabel(workspace.status)}</div>
                    </div>
                    <div className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                      {getWorkspaceStatusLabel(workspace.status)}
                    </div>
                  </div>
                  <div className="mt-3 text-sm leading-6 text-ink-700">{workspace.summary}</div>
                  <div className="mt-4 text-xs uppercase tracking-[0.16em] text-ink-500">
                    Last updated{" "}
                    {workspace.key === "cv" && relatedVersion
                      ? formatDate(relatedVersion.lastEdited)
                      : workspace.key !== "cv" &&
                          materialDrafts.find((draft) => draft.workspace === workspace.key)?.updatedAt
                        ? formatDate(materialDrafts.find((draft) => draft.workspace === workspace.key)!.updatedAt)
                        : "Not yet"}
                  </div>
                  {workspace.actionTo || workspace.actionHref ? (
                    <div className="mt-4">
                      {workspace.actionHref ? (
                        <Button asChild size="sm" variant="outline">
                          <a href={workspace.actionHref} rel="noreferrer" target="_blank">
                            {workspace.actionLabel}
                          </a>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="outline">
                          <Link to={workspace.actionTo ?? `/jobs/${job.id}`}>{workspace.actionLabel}</Link>
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>
              ))}
          </div>
        </section>
      </section>

      <aside className="page-rail">
        <div className="support-card">
          <div className="section-label">Action Rail</div>
          <div className="mt-5 grid gap-3">
            {needsReview ? (
              <Button onClick={() => void markJobReviewed(job.id)} variant="secondary">
                Review Role
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link to={`/cv-studio?job=${job.id}&tab=role-context`}>
                  <Sparkles className="h-4 w-4" />
                  Open CV Studio
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <a href={job.originalUrl} rel="noreferrer" target="_blank">
                Open Original Listing
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
            <Button
              disabled={job.workflowStage !== "cv_ready"}
              onClick={() => {
                void applyToJob(job.id);
                window.open(job.originalUrl, "_blank", "noopener,noreferrer");
              }}
              variant="outline"
            >
              Apply via Job Link
            </Button>
            <Button asChild variant="outline">
              <Link to="/applications">Log Follow-up</Link>
            </Button>
          </div>
          <div className="mt-5 rounded-[20px] border border-accent-200/70 bg-accent-100/34 px-4 py-4 text-sm leading-6 text-ink-700">
            <div className="section-label">Recommended action</div>
            <div className="mt-2 text-ink-950">{nextAction}</div>
            <div className="mt-2 text-ink-600">Candidate remains editor of record.</div>
          </div>
        </div>

        <div className="support-card">
          <div className="section-label">Workflow State</div>
          <div className="mt-4 grid gap-3">
            <ActionTile label="Stage" value={getStageSupportCopy(displayStage)} />
            {relatedVersion ? <ActionTile label="Linked CV" value={relatedVersion.name} /> : null}
            {latestApplication ? <ActionTile label="Tracking" value={latestApplication.nextAction} /> : null}
          </div>
        </div>

        {importedEmail ? (
          <EmailOriginCard confidence={confidence} email={importedEmail} title="Source Context" />
        ) : (
          <div className="support-card">
            <div className="section-label">Source Context</div>
            <div className="mt-4 flex items-start gap-3 text-sm leading-6 text-ink-700">
              <Mail className="mt-0.5 h-4 w-4 text-ink-500" />
              <span>{getJobConfidenceNarrative(job, importedEmail)}</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function ContextBox({
  label,
  tone = "default",
  value,
}: {
  label: string;
  tone?: "accent" | "default";
  value: string;
}) {
  return (
    <div className={`stage-matrix-card ${tone === "accent" ? "border-accent-200/70 bg-accent-100/36" : ""}`}>
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function ActionTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] bg-ink-50/82 px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function ListCard({ items, title }: { items: string[]; title: string }) {
  return (
    <div className="stage-matrix-card">
      <div className="section-label">{title}</div>
      <div className="mt-3 space-y-3">
        {items.map((item) => (
          <div className="rounded-[16px] bg-white px-4 py-3 text-sm leading-6 text-ink-700" key={item}>
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function DecisionPanel({
  label,
  tone = "default",
  value,
}: {
  label: string;
  tone?: "default" | "warning";
  value: string;
}) {
  return (
    <div className={`stage-matrix-card ${tone === "warning" ? "border-amber-200/80 bg-amber-100/75" : ""}`}>
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}
