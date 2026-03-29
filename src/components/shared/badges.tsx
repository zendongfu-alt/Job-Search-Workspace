import { Badge } from "@/components/ui/badge";
import { getImportConfidenceLabel } from "@/features/email-import/workflow";
import {
  getDisplayStageLabel,
  getStageBadgeVariant,
  type JobDisplayStage,
} from "@/features/jobs/stage-display";
import type {
  ApplicationStatus,
  ImportConfidence,
  JobPriority,
  JobStatus,
  WorkflowStage,
} from "@/types";

export function StatusBadge({
  status,
}: {
  status: ApplicationStatus | JobStatus;
}) {
  const variants: Record<
    ApplicationStatus | JobStatus,
    "neutral" | "accent" | "warning" | "danger" | "violet"
  > = {
    new: "neutral",
    interested: "accent",
    ready_to_apply: "violet",
    ignored: "danger",
    applied: "accent",
    to_apply: "warning",
    interview: "violet",
    rejected: "danger",
    offer: "accent",
  };

  const labels: Record<ApplicationStatus | JobStatus, string> = {
    new: "New",
    interested: "Interested",
    ready_to_apply: "Ready",
    ignored: "Ignored",
    applied: "Applied",
    to_apply: "To Apply",
    interview: "Interview",
    rejected: "Rejected",
    offer: "Offer",
  };

  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: JobPriority }) {
  const variants: Record<JobPriority, "danger" | "warning" | "neutral"> = {
    high: "danger",
    medium: "warning",
    low: "neutral",
  };

  return <Badge variant={variants[priority]}>{priority}</Badge>;
}

export function WorkflowStageBadge({ stage }: { stage: WorkflowStage }) {
  return <Badge variant={getStageBadgeVariant()[stage]}>{getDisplayStageLabel(stage)}</Badge>;
}

export function JobStageBadge({ stage }: { stage: JobDisplayStage }) {
  return <Badge variant={getStageBadgeVariant()[stage]}>{getDisplayStageLabel(stage)}</Badge>;
}

export function ImportConfidenceBadge({
  confidence,
}: {
  confidence: ImportConfidence;
}) {
  const variants: Record<
    ImportConfidence,
    "neutral" | "accent" | "warning" | "danger" | "violet"
  > = {
    needs_review: "danger",
    parsed_preview_only: "warning",
    workflow_ready: "accent",
  };

  return <Badge variant={variants[confidence]}>{getImportConfidenceLabel(confidence)}</Badge>;
}
