import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JobStageBadge } from "@/components/shared/badges";
import { candidateProfile } from "@/data/mockData";
import { useEmailImport } from "@/features/email-import/hooks/use-email-import";
import {
  getActiveDraftJobs,
  getJobsNeedingReview,
  getPrimaryJobAction,
  getWorkflowReadyJobs,
} from "@/features/email-import/workflow";
import {
  getJobDisplayStage,
  getStageSupportCopy,
} from "@/features/jobs/stage-display";
import { useWorkspace } from "@/features/workspace/use-workspace";
import { formatRelativeFreshness, percent } from "@/lib/format";
import { cn } from "@/lib/utils";

const RENDER_TIME = Date.now();

export function DashboardPage() {
  const { applications, jobs } = useWorkspace();
  const { importedEmails, getImportedEmailForJob } = useEmailImport();

  const reviewQueue = getJobsNeedingReview(jobs, getImportedEmailForJob);
  const workflowReady = getWorkflowReadyJobs(jobs, getImportedEmailForJob);
  const activeDrafts = getActiveDraftJobs(jobs, getImportedEmailForJob);
  const featuredJob = reviewQueue[0] ?? workflowReady[0] ?? activeDrafts[0] ?? jobs[0] ?? null;
  const jobsInMotion = [...activeDrafts, ...workflowReady]
    .filter((job) => job.id !== featuredJob?.id)
    .slice(0, 4);

  if (!featuredJob) {
    return (
      <div className="hero-card animate-fade-up">
        <div className="section-label">Mission Control</div>
        <h1 className="page-title mt-3">No active jobs are available yet.</h1>
      </div>
    );
  }

  const featuredEmail = getImportedEmailForJob(featuredJob);
  const featuredAction = getPrimaryJobAction(featuredJob, featuredEmail);
  const featuredStage = getJobDisplayStage(
    featuredJob,
    featuredEmail,
    applications.filter((item) => item.jobId === featuredJob.id),
  );
  const strongestRisk = featuredJob.riskNotes[0] ?? "No material blocker is visible yet.";
  const whySurfaced = featuredJob.surfacedReason;
  const strongestFit = featuredJob.strongestFitSignal;
  const nextAction = featuredJob.recommendedNextAction;
  const followUpsDue = applications.filter(
    (item) => item.followUpDate && new Date(item.followUpDate).getTime() <= RENDER_TIME,
  ).length;
  const interviewsUpcoming = applications.filter((item) => item.status === "interview").length;
  const pipelineActive = applications.filter((item) => item.status !== "rejected").length;

  return (
    <div className="page-grid">
      <section className="page-main">
        <div className="page-strip animate-fade-up">
          <div className="page-strip-hero">
            <div className="section-label">Mission Control</div>
            <h1 className="page-title">Welcome back, {candidateProfile.name.split(" ")[0]}.</h1>
            <p className="text-sm leading-7 md:text-[15px] md:leading-8" style={{ color: 'var(--muted-foreground)' }}>
              Focus the day on one job first. Review, prepare, apply, and follow up in sequence.
            </p>
          </div>
          <div className="context-strip lg:max-w-[360px] animate-slide-in-right stagger-1">
            <div className="section-label">Today Command Strip</div>
            <div className="mt-3 text-sm leading-6" style={{ color: 'var(--muted-foreground)' }}>
              {reviewQueue.length} roles need review, {activeDrafts.length} are in CV work, and{" "}
              {followUpsDue} follow-ups are due.
            </div>
          </div>
        </div>

        <section className="hero-card animate-fade-up stagger-2">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <JobStageBadge stage={featuredStage} />
                <div className="rounded-full bg-accent-100 dark:bg-accent-800/20 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800 dark:text-accent-300 transition-theme">
                  {percent(featuredJob.matchScore)} match
                </div>
                <div className="rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-theme" style={{ background: 'var(--muted)', color: 'var(--muted-foreground)' }}>
                  Posted {formatRelativeFreshness(featuredJob.postedDate)}
                </div>
              </div>
              <div>
                <div className="section-label">Highest-priority job</div>
                <h2 className="mt-3 font-display text-[34px] font-extrabold leading-[0.98] tracking-[-0.06em] md:text-[42px]" style={{ color: 'var(--foreground)' }}>
                  {featuredJob.title}
                </h2>
                <div className="mt-3 text-[15px]" style={{ color: 'var(--muted-foreground)' }}>
                  {featuredJob.company} / {featuredJob.location}
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-3">
                <SignalCard label="Why surfaced" value={whySurfaced} index={0} />
                <SignalCard label="Strongest fit" value={strongestFit} tone="accent" index={1} />
                <SignalCard label="Key risk / gap" value={strongestRisk} tone="warning" index={2} />
              </div>
              <div className="rounded-[22px] border border-accent-200/70 dark:border-accent-700/50 bg-accent-100/36 dark:bg-accent-800/10 px-5 py-4 text-sm leading-6 transition-theme animate-fade-up stagger-3">
                <div className="section-label">Next action</div>
                <div className="mt-2 font-medium" style={{ color: 'var(--foreground)' }}>{nextAction}</div>
                <div className="mt-2" style={{ color: 'var(--muted-foreground)' }}>{getStageSupportCopy(featuredStage)}</div>
              </div>
              <div className="flex flex-wrap items-center gap-3 animate-fade-up stagger-4">
                <PrimaryAction action={featuredAction} fallbackTo={`/jobs/${featuredJob.id}`} />
                <Button asChild variant="outline">
                  <Link to={`/jobs/${featuredJob.id}`}>Open Job</Link>
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="support-card animate-slide-in-right stagger-2">
                <div className="section-label">Worth-applying signal</div>
                <div className="mt-3 font-display text-[24px] font-semibold tracking-[-0.04em]" style={{ color: 'var(--foreground)' }}>
                  Worth focused effort
                </div>
                <div className="mt-2 text-sm leading-6" style={{ color: 'var(--muted-foreground)' }}>{featuredJob.whyPursue}</div>
              </div>
              <div className="quiet-card animate-slide-in-right stagger-3">
                <div className="section-label">Current stage</div>
                <div className="mt-3 flex items-center gap-3">
                  <JobStageBadge stage={featuredStage} />
                  <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>{featuredJob.source}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="support-card animate-fade-up stagger-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="section-label">Jobs already in motion</div>
              <h3 className="mt-2 font-display text-[24px] font-semibold tracking-[-0.04em]" style={{ color: 'var(--foreground)' }}>
                Keep momentum on active work
              </h3>
            </div>
            <Link 
              className="inline-flex items-center gap-2 text-sm font-medium text-accent-800 dark:text-accent-500 transition-transform-smooth hover:gap-3 group" 
              to="/applications"
            >
              Open execution board
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {jobsInMotion.map((job, index) => {
              const jobEmail = getImportedEmailForJob(job);
              const stage = getJobDisplayStage(
                job,
                jobEmail,
                applications.filter((item) => item.jobId === job.id),
              );
              const blocker = job.riskNotes[0] ?? "No blocker called out.";

              return (
                <Link 
                  className={cn(
                    "quiet-card block group animate-fade-up",
                    `stagger-${index + 1}`
                  )}
                  key={job.id} 
                  to={`/jobs/${job.id}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[18px] font-semibold leading-7 transition-colors group-hover:text-accent-800 dark:group-hover:text-accent-500" style={{ color: 'var(--foreground)' }}>
                        {job.title}
                      </div>
                      <div className="mt-1 text-sm" style={{ color: 'var(--muted-foreground)' }}>{job.company}</div>
                    </div>
                    <JobStageBadge stage={stage} />
                  </div>
                  <div className="mt-4 grid gap-3 text-sm leading-6" style={{ color: 'var(--muted-foreground)' }}>
                    <div>
                      <div className="section-label">Blocker</div>
                      <div className="mt-1">{blocker}</div>
                    </div>
                    <div>
                      <div className="section-label">Next step</div>
                      <div className="mt-1">{job.recommendedNextAction}</div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </section>

      <aside className="page-rail">
        <div className="support-card animate-slide-in-right stagger-1">
          <div className="section-label">Pipeline Pulse</div>
          <div className="mt-5 grid gap-4">
            <PulseStat label="Active applications" value={`${pipelineActive}`} index={0} />
            <PulseStat label="Interviews upcoming" value={`${interviewsUpcoming}`} index={1} />
            <PulseStat label="Follow-ups due" value={`${followUpsDue}`} index={2} />
          </div>
        </div>

        <div className="support-card animate-slide-in-right stagger-2">
          <div className="section-label">Intake Pulse</div>
          <div className="mt-5 grid gap-4">
            <PulseStat label="Imported today" value={`${importedEmails.length}`} index={0} />
            <PulseStat label="Need review" value={`${reviewQueue.length}`} index={1} />
            <PulseStat label="Worth applying" value={`${workflowReady.length}`} index={2} />
          </div>
        </div>
      </aside>
    </div>
  );
}

function SignalCard({
  label,
  tone = "default",
  value,
  index = 0,
}: {
  label: string;
  tone?: "accent" | "default" | "warning";
  value: string;
  index?: number;
}) {
  const toneClass =
    tone === "accent"
      ? "border-accent-200/70 dark:border-accent-700/50 bg-accent-100/40 dark:bg-accent-800/15"
      : tone === "warning"
        ? "border-amber-200/80 dark:border-amber-700/50 bg-amber-100/75 dark:bg-amber-800/15"
        : "border-ink-200/80 dark:border-ink-300/50 bg-ink-50/76 dark:bg-ink-100/50";

  return (
    <div 
      className={cn(
        "stage-matrix-card transition-theme hover-lift",
        toneClass,
        "animate-fade-up",
        `stagger-${index + 1}`
      )}
    >
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6" style={{ color: 'var(--muted-foreground)' }}>{value}</div>
    </div>
  );
}

function PulseStat({ 
  label, 
  value,
  index = 0,
}: { 
  label: string; 
  value: string;
  index?: number;
}) {
  return (
    <div 
      className={cn(
        "rounded-[18px] px-4 py-4 transition-theme hover-lift",
        "animate-fade-up",
        `stagger-${index + 1}`
      )}
      style={{ background: 'var(--muted)' }}
    >
      <div className="section-label">{label}</div>
      <div 
        className="mt-2 font-display text-[28px] font-semibold tracking-[-0.05em]" 
        style={{ color: 'var(--foreground)' }}
      >
        {value}
      </div>
    </div>
  );
}

function PrimaryAction({
  action,
  fallbackTo,
}: {
  action: ReturnType<typeof getPrimaryJobAction>;
  fallbackTo: string;
}) {
  if (action.href) {
    return (
      <Button asChild variant="secondary" animation="hover">
        <a href={action.href} rel="noreferrer" target="_blank">
          Review Role
        </a>
      </Button>
    );
  }

  return (
    <Button asChild variant="secondary" animation="hover">
      <Link to={fallbackTo}>Review Role</Link>
    </Button>
  );
}
