import type { Application, Job, JobMaterialDraft, ResumeVersion } from "@/types";
import type { JobCvAnalysis } from "@/features/workspace/workflow-engine";

export type JobWorkspaceKey =
  | "review"
  | "cv"
  | "cover_letter"
  | "form_prep"
  | "outreach"
  | "apply"
  | "tracking";

export type JobWorkspaceStatus =
  | "not_started"
  | "recommended"
  | "in_progress"
  | "ready"
  | "blocked"
  | "complete";

export type JobWorkspaceItem = {
  key: JobWorkspaceKey;
  label: string;
  status: JobWorkspaceStatus;
  summary: string;
  actionLabel?: string;
  actionTo?: string;
  actionHref?: string;
};

export type JobOrchestrationSnapshot = {
  recommendedNextStep: string;
  headline: string;
  workspaces: JobWorkspaceItem[];
};

function isHighValueRole(job: Job, analysis: JobCvAnalysis) {
  return job.priority === "high" || analysis.worthApplying === "strong_yes";
}

export function buildJobOrchestrationSnapshot(
  job: Job,
  analysis: JobCvAnalysis,
  relatedVersion: ResumeVersion | null,
  applications: Application[],
  materialDrafts: JobMaterialDraft[],
  needsReview: boolean,
): JobOrchestrationSnapshot {
  const hasApplication = applications.length > 0;
  const latestApplication = applications[0] ?? null;
  const highValueRole = isHighValueRole(job, analysis);
  const coverLetterDraft =
    materialDrafts.find((draft) => draft.workspace === "cover_letter") ?? null;
  const formPrepDraft =
    materialDrafts.find((draft) => draft.workspace === "form_prep") ?? null;
  const outreachDraft =
    materialDrafts.find((draft) => draft.workspace === "outreach") ?? null;

  const workspaces: JobWorkspaceItem[] = [
    {
      key: "review",
      label: "Review Role",
      status: needsReview ? "recommended" : "complete",
      summary: needsReview
        ? "Validate the role, decide if it deserves focused effort, and confirm the next step."
        : "Role review is complete and the job can progress through the execution chain.",
      actionLabel: needsReview ? "Review Role" : "Open Job Detail",
      actionTo: `/jobs/${job.id}`,
    },
    {
      key: "cv",
      label: "CV Tailoring",
      status:
        job.workflowStage === "cv_in_progress"
          ? "in_progress"
          : job.workflowStage === "cv_ready" || job.workflowStage === "applied"
            ? "ready"
            : analysis.worthApplying === "hold"
              ? "blocked"
              : needsReview
                ? "blocked"
                : "recommended",
      summary:
        relatedVersion && (job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready" || job.workflowStage === "applied")
          ? `${relatedVersion.name} is linked to this role.`
          : analysis.worthApplying === "hold"
            ? "Do not invest tailoring time until the role signal improves."
            : "Prepare a job-specific CV version once the role is approved.",
      actionLabel:
        job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready"
          ? "Open CV Studio"
          : !needsReview && analysis.worthApplying !== "hold"
            ? "Start CV Tailoring"
            : undefined,
      actionTo:
        job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready" || (!needsReview && analysis.worthApplying !== "hold")
          ? `/cv-studio?job=${job.id}&tab=${job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready" ? "working-draft" : "ai-collaboration"}`
          : undefined,
    },
    {
      key: "cover_letter",
      label: "Cover Letter",
      status: coverLetterDraft
        ? coverLetterDraft.status === "ready"
          ? "ready"
          : coverLetterDraft.status === "draft"
            ? "in_progress"
            : highValueRole && !needsReview && analysis.worthApplying !== "hold"
              ? "recommended"
              : "not_started"
        : highValueRole && !needsReview && analysis.worthApplying !== "hold"
          ? "recommended"
          : "not_started",
      summary:
        coverLetterDraft?.summary ??
        (highValueRole
          ? "Reserve cover letters for high-value roles where additional narrative should improve conversion."
          : "No cover letter work is needed yet for this role."),
      actionLabel:
        highValueRole && !needsReview && analysis.worthApplying !== "hold"
          ? "Open Cover Letter"
          : undefined,
      actionTo:
        highValueRole && !needsReview && analysis.worthApplying !== "hold"
          ? `/jobs/${job.id}/materials/cover-letter`
          : undefined,
    },
    {
      key: "form_prep",
      label: "Form Prep",
      status: formPrepDraft
        ? formPrepDraft.status === "ready"
          ? "ready"
          : formPrepDraft.status === "draft"
            ? "in_progress"
            : job.workflowStage === "cv_ready"
              ? "recommended"
              : "not_started"
        : job.workflowStage === "cv_ready"
          ? "recommended"
          : "not_started",
      summary:
        formPrepDraft?.summary ??
        (job.workflowStage === "cv_ready"
          ? "Prepare reusable answers and field text before opening the application form."
          : "Form preparation starts after the CV is ready."),
      actionLabel: job.workflowStage === "cv_ready" ? "Open Form Prep" : undefined,
      actionTo: job.workflowStage === "cv_ready" ? `/jobs/${job.id}/materials/form-prep` : undefined,
    },
    {
      key: "outreach",
      label: "Outreach",
      status: outreachDraft
        ? outreachDraft.status === "ready"
          ? "ready"
          : outreachDraft.status === "draft"
            ? "in_progress"
            : highValueRole && !needsReview
              ? "recommended"
              : "not_started"
        : highValueRole && !needsReview
          ? "recommended"
          : "not_started",
      summary:
        outreachDraft?.summary ??
        (highValueRole
          ? "Create a role-specific outreach draft for strategic follow-up."
          : "Outreach is optional and should only follow high-value opportunities."),
      actionLabel: highValueRole && !needsReview ? "Open Outreach Draft" : undefined,
      actionTo: highValueRole && !needsReview ? `/jobs/${job.id}/materials/outreach` : undefined,
    },
    {
      key: "apply",
      label: "Apply",
      status:
        job.workflowStage === "applied"
          ? "complete"
          : job.workflowStage === "cv_ready"
            ? "ready"
            : needsReview || analysis.worthApplying === "hold"
              ? "blocked"
              : "not_started",
      summary:
        job.workflowStage === "applied"
          ? "The role has already been submitted through the original listing."
          : job.workflowStage === "cv_ready"
            ? latestApplication?.packageSummary ??
              "The role is ready for manual submission via the original job link."
            : "Manual apply stays blocked until the role is reviewed and the CV is ready.",
      actionLabel: job.workflowStage === "cv_ready" ? "Apply via Job Link" : undefined,
      actionHref: job.workflowStage === "cv_ready" ? job.originalUrl : undefined,
    },
    {
      key: "tracking",
      label: "Track Status",
      status: hasApplication ? "in_progress" : "not_started",
      summary: hasApplication
        ? `Latest status: ${latestApplication?.status.replaceAll("_", " ") ?? "applied"}. ${latestApplication?.nextAction ?? "Keep follow-ups and interviews attached to this job."}`
        : "Tracking begins after a manual submission is recorded.",
      actionLabel: hasApplication ? "Open Applications" : undefined,
      actionTo: hasApplication ? "/applications" : undefined,
    },
  ];

  const headline = needsReview
    ? "Review this role before spending materials effort."
    : analysis.worthApplying === "hold"
      ? "Hold this role until the signal is stronger."
      : job.workflowStage === "cv_ready"
        ? "Materials are ready. Move to manual apply and tracking."
        : "This role is worth progressing through the execution chain.";

  const recommendedNextStep =
    workspaces.find((item) => item.status === "recommended")?.label ??
    workspaces.find((item) => item.status === "ready")?.label ??
    "Track Status";

  return {
    recommendedNextStep,
    headline,
    workspaces,
  };
}

export function getWorkspaceStatusLabel(status: JobWorkspaceStatus) {
  return {
    not_started: "Not started",
    recommended: "Recommended",
    in_progress: "In progress",
    ready: "Ready",
    blocked: "Blocked",
    complete: "Complete",
  }[status];
}
