import type { Job, WorkflowStage, Application } from "@/types";
import type { ImportedEmail } from "@/features/email-import/types";
import {
  getImportConfidence,
  isRoleReviewRequired,
  isRoleWorkflowReady,
} from "@/features/email-import/workflow";

export type JobDisplayStage =
  | "imported"
  | "in_review"
  | "worth_applying"
  | "cv_in_progress"
  | "cv_ready"
  | "applied"
  | "follow_up"
  | "closed";

export function getDisplayStageLabel(stage: JobDisplayStage | WorkflowStage) {
  return {
    imported: "Imported",
    in_review: "In Review",
    worth_applying: "Worth Applying",
    reviewed: "Worth Applying",
    cv_in_progress: "CV In Progress",
    cv_ready: "CV Ready",
    applied: "Applied",
    follow_up: "Follow-up",
    archived: "Closed",
    closed: "Closed",
  }[stage];
}

export function getJobDisplayStage(
  job: Job,
  importedEmail?: ImportedEmail | null,
  applications: Application[] = [],
): JobDisplayStage {
  if (job.workflowStage === "archived") {
    return "closed";
  }

  if (job.workflowStage === "applied") {
    const activeApplication =
      applications.find((item) => item.status === "offer" || item.status === "interview") ??
      applications.find((item) => Boolean(item.followUpDate)) ??
      null;

    return activeApplication ? "follow_up" : "applied";
  }

  if (job.workflowStage === "cv_ready") {
    return "cv_ready";
  }

  if (job.workflowStage === "cv_in_progress") {
    return "cv_in_progress";
  }

  if (isRoleWorkflowReady(job, importedEmail)) {
    return "worth_applying";
  }

  if (isRoleReviewRequired(job, importedEmail)) {
    return getImportConfidence(job, importedEmail) === "needs_review"
      ? "imported"
      : "in_review";
  }

  return "imported";
}

export function getStageBadgeVariant() {
  return {
    imported: "neutral",
    in_review: "warning",
    worth_applying: "accent",
    reviewed: "accent",
    cv_in_progress: "accent",
    cv_ready: "violet",
    applied: "neutral",
    follow_up: "warning",
    archived: "danger",
    closed: "danger",
  } as const satisfies Record<
    JobDisplayStage | WorkflowStage,
    "neutral" | "accent" | "warning" | "danger" | "violet"
  >;
}

export function getStageSupportCopy(stage: JobDisplayStage) {
  return {
    imported: "Imported into the workspace, but still too early to trust.",
    in_review: "Worth a closer read before you spend tailoring time.",
    worth_applying: "Signal is strong enough to justify focused preparation.",
    cv_in_progress: "The CV work has started, but one material still blocks submission.",
    cv_ready: "The CV is ready. Manual apply is the next deliberate handoff.",
    applied: "The application is logged. Tracking now becomes the main job.",
    follow_up: "An active follow-up or interview thread is now the main work.",
    closed: "This role is no longer active in the execution chain.",
  }[stage];
}
