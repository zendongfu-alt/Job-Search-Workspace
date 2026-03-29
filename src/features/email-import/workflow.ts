import type { ImportedEmail } from "@/features/email-import/types";
import type { ImportConfidence, Job } from "@/types";

export type JobAction = {
  label: string;
  to?: string;
  href?: string;
  external?: boolean;
  variant: "secondary" | "outline" | "ghost";
};

export type JobWorkflowBucket =
  | "needs_review"
  | "workflow_ready"
  | "active_draft"
  | "applied";

export function getImportConfidenceLabel(confidence: ImportConfidence) {
  return {
    needs_review: "Needs Review",
    parsed_preview_only: "Partial Context",
    workflow_ready: "Workflow Ready",
  }[confidence];
}

export function getImportConfidenceNarrative(confidence: ImportConfidence) {
  return {
    needs_review:
      "The source signal is still too thin to trust. Validate the original listing before you open deeper materials work.",
    parsed_preview_only:
      "The role is structured enough to inspect, but the context is still partial. Keep preparation cautious until a human checkpoint confirms it.",
    workflow_ready:
      "The job context is stable enough to move into tailored preparation once you confirm it deserves effort.",
  }[confidence];
}

export function getImportConfidenceActionGuidance(confidence: ImportConfidence) {
  return {
    needs_review: "Validate the listing before spending any materials effort.",
    parsed_preview_only: "Treat the role as partial context until you explicitly approve it for preparation.",
    workflow_ready: "You can move this role into CV and materials preparation.",
  }[confidence];
}

export function getImportConfidenceWorkspacePosture(confidence: ImportConfidence) {
  return {
    needs_review:
      "Keep this workspace in a cautious posture. Use it to inspect fit and prepare notes, but do not treat the role as ready for deep tailoring.",
    parsed_preview_only:
      "This workspace can support prep, but the role still has partial context. Do not rely on the draft as final until the role passes review.",
    workflow_ready:
      "This workspace can move at full preparation depth. Keep the material grounded to the role and candidate evidence.",
  }[confidence];
}

export function getImportConfidence(
  job: Job,
  email?: ImportedEmail | null,
): ImportConfidence {
  const hasThinGmailContext =
    job.source === "Gmail Import" &&
    (job.summary.includes("Source matched, but role context is still thin") ||
      job.recommendedNextAction.toLowerCase().includes("continue review") ||
      job.requiredSkills.length < 3 ||
      job.fitReasons.length < 2);

  if (hasThinGmailContext) {
    return "parsed_preview_only";
  }

  if (job.importConfidence) {
    return job.importConfidence;
  }

  if (email?.importConfidence) {
    return email.importConfidence;
  }

  if (job.workflowStage === "reviewed" || job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready" || job.workflowStage === "applied") {
    return "workflow_ready";
  }

  if (job.workflowStage === "imported") {
    return "parsed_preview_only";
  }

  return "workflow_ready";
}

export function getJobConfidenceNarrative(job: Job, email?: ImportedEmail | null) {
  return getImportConfidenceNarrative(getImportConfidence(job, email));
}

export function isRoleReviewRequired(job: Job, email?: ImportedEmail | null) {
  return (
    (job.workflowStage === "imported" || job.workflowStage === "reviewed") &&
    getImportConfidence(job, email) !== "workflow_ready"
  );
}

export function isRoleWorkflowReady(job: Job, email?: ImportedEmail | null) {
  if (job.workflowStage === "archived") return false;
  if (job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready") return true;
  return job.workflowStage === "reviewed" && getImportConfidence(job, email) === "workflow_ready";
}

export function getJobWorkflowBucket(job: Job, email?: ImportedEmail | null): JobWorkflowBucket | null {
  if (job.workflowStage === "archived") return null;
  if (job.workflowStage === "applied") return "applied";
  if (job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready") {
    return "active_draft";
  }
  if (isRoleWorkflowReady(job, email)) return "workflow_ready";
  return "needs_review";
}

export function getPrimaryJobAction(job: Job, email?: ImportedEmail | null): JobAction {
  if (job.workflowStage === "applied") {
    return {
      label: "View Application",
      to: "/applications",
      variant: "outline",
    };
  }

  if (job.workflowStage === "cv_ready") {
    return {
      label: "Apply via Job Link",
      href: job.originalUrl,
      external: true,
      variant: "secondary",
    };
  }

  if (job.workflowStage === "cv_in_progress") {
    return {
      label: "Continue Draft",
      to: `/cv-studio?job=${job.id}&tab=working-draft`,
      variant: "secondary",
    };
  }

  if (isRoleWorkflowReady(job, email)) {
    return {
      label: "Start CV Collaboration",
      to: `/cv-studio?job=${job.id}&tab=ai-collaboration`,
      variant: "secondary",
    };
  }

  return {
    label: "Review Role",
    to: `/jobs/${job.id}`,
    variant: "outline",
  };
}

export function getSecondaryJobAction(job: Job, email?: ImportedEmail | null): JobAction {
  if (job.workflowStage === "applied") {
    return {
      label: "Track Status",
      to: "/applications",
      variant: "outline",
    };
  }

  if (job.workflowStage === "cv_ready") {
    return {
      label: "Open Draft",
      to: `/cv-studio?job=${job.id}&tab=working-draft`,
      variant: "outline",
    };
  }

  if (
    job.workflowStage === "cv_in_progress" ||
    (job.workflowStage === "reviewed" && getImportConfidence(job, email) === "workflow_ready")
  ) {
    return {
      label: "Open Draft",
      to: `/cv-studio?job=${job.id}&tab=working-draft`,
      variant: "outline",
    };
  }

  if (email?.mailboxUrl) {
    return {
      label: "Open Email Context",
      href: email.mailboxUrl,
      external: true,
      variant: "ghost",
    };
  }

  return {
    label: "Open Role",
    to: `/jobs/${job.id}`,
    variant: "ghost",
  };
}

export function getJobActionAnchor(job: Job, email?: ImportedEmail | null) {
  if (job.workflowStage === "applied") {
    return "/applications";
  }

  if (job.workflowStage === "cv_ready") {
    return job.originalUrl;
  }

  if (job.workflowStage === "cv_in_progress") {
    return `/cv-studio?job=${job.id}&tab=working-draft`;
  }

  if (isRoleWorkflowReady(job, email)) {
    return `/cv-studio?job=${job.id}&tab=ai-collaboration`;
  }

  return `/jobs/${job.id}`;
}

export function getDashboardPriorityJobs(
  jobs: Job[],
  getEmail: (job: Job) => ImportedEmail | null,
) {
  return jobs
    .filter((job) => {
      if (job.workflowStage === "archived") {
        return false;
      }

      if (job.workflowStage === "imported" || job.workflowStage === "applied") {
        return false;
      }

      return isRoleWorkflowReady(job, getEmail(job));
    })
    .sort((left, right) => {
      const rightScore = getDashboardPriorityScore(right, getEmail(right));
      const leftScore = getDashboardPriorityScore(left, getEmail(left));
      return rightScore - leftScore;
    });
}

export function getJobsNeedingReview(
  jobs: Job[],
  getEmail: (job: Job) => ImportedEmail | null,
) {
  return jobs
    .filter((job) => isRoleReviewRequired(job, getEmail(job)))
    .sort((left, right) => right.matchScore - left.matchScore);
}

export function getWorkflowReadyJobs(
  jobs: Job[],
  getEmail: (job: Job) => ImportedEmail | null,
) {
  return jobs
    .filter((job) => getJobWorkflowBucket(job, getEmail(job)) === "workflow_ready")
    .sort((left, right) => {
      const rightScore = getDashboardPriorityScore(right, getEmail(right));
      const leftScore = getDashboardPriorityScore(left, getEmail(left));
      return rightScore - leftScore;
    });
}

export function getActiveDraftJobs(
  jobs: Job[],
  getEmail: (job: Job) => ImportedEmail | null,
) {
  return jobs
    .filter((job) => getJobWorkflowBucket(job, getEmail(job)) === "active_draft")
    .sort((left, right) => {
      const rightScore = getDashboardPriorityScore(right, getEmail(right));
      const leftScore = getDashboardPriorityScore(left, getEmail(left));
      return rightScore - leftScore;
    });
}

export function getActiveWorkflowJobs(
  jobs: Job[],
  getEmail: (job: Job) => ImportedEmail | null,
) {
  return jobs
    .filter((job) => {
      const bucket = getJobWorkflowBucket(job, getEmail(job));
      return bucket === "workflow_ready" || bucket === "active_draft" || bucket === "applied";
    })
    .sort((left, right) => {
      const rightScore = getDashboardPriorityScore(right, getEmail(right));
      const leftScore = getDashboardPriorityScore(left, getEmail(left));
      return rightScore - leftScore;
    });
}

function getDashboardPriorityScore(job: Job, email?: ImportedEmail | null) {
  const stageWeight = {
    imported: 0,
    reviewed: 24,
    cv_in_progress: 56,
    cv_ready: 68,
    applied: 16,
    archived: -999,
  }[job.workflowStage];

  const confidenceWeight = {
    needs_review: -56,
    parsed_preview_only: -28,
    workflow_ready: 22,
  }[getImportConfidence(job, email)];

  const ageHours = Math.max(
    0,
    (Date.now() - new Date(job.importedAt).getTime()) / (1000 * 60 * 60),
  );
  const urgencyWeight = Math.max(0, 18 - Math.min(ageHours / 8, 18));

  return stageWeight + confidenceWeight + urgencyWeight + job.matchScore;
}
