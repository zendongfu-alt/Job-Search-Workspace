export type JobStatus =
  | "new"
  | "interested"
  | "ready_to_apply"
  | "ignored"
  | "applied";

export type JobPriority = "high" | "medium" | "low";

export type JobSource =
  | "LinkedIn"
  | "Indeed"
  | "eFinancialCareers"
  | "Email Import"
  | "Gmail Import";

export type ApplicationStatus =
  | "to_apply"
  | "applied"
  | "interview"
  | "rejected"
  | "offer";

export type WorkflowStage =
  | "imported"
  | "reviewed"
  | "cv_in_progress"
  | "cv_ready"
  | "applied"
  | "archived";

export type MaterialWorkspace =
  | "cover_letter"
  | "form_prep"
  | "outreach";

export type MaterialDraftStatus = "not_started" | "draft" | "ready";

export type ImportConfidence =
  | "needs_review"
  | "parsed_preview_only"
  | "workflow_ready";

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  source: JobSource;
  postedDate: string;
  importedAt: string;
  status: JobStatus;
  priority: JobPriority;
  matchScore: number;
  salaryRange: string;
  workModel: string;
  category: string;
  summary: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  keySkills: string[];
  fitReasons: string[];
  riskNotes: string[];
  notes: string[];
  tags: string[];
  originalUrl: string;
  workflowStage: WorkflowStage;
  surfacedReason: string;
  strongestFitSignal: string;
  recommendedNextAction: string;
  whyPursue: string;
  linkedResumeVersionId?: string;
  importMetadata?: JobImportMetadata;
  importConfidence?: ImportConfidence;
};

export type JobImportMetadata = {
  importChannel: "gmail";
  importedEmailId: string;
  sender: string;
  subject: string;
  receivedAt: string;
};

export type ResumeVersion = {
  id: string;
  name: string;
  targetRole: string;
  lastEdited: string;
  readiness: "draft" | "reviewing" | "ready";
  highlights: string[];
  changes: string[];
  keywords: string[];
  linkedJobIds: string[];
  workflowStage: Extract<WorkflowStage, "cv_in_progress" | "cv_ready">;
  editorNote: string;
};

export type Application = {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  dateApplied: string;
  resumeVersionId: string;
  resumeVersionName: string;
  source: JobSource;
  status: ApplicationStatus;
  lastUpdated: string;
  lastInteraction: string | null;
  followUpDate: string | null;
  nextAction: string;
  packageSummary: string;
  manualApplyConfirmed: boolean;
  notes: string;
  workflowStage: Extract<WorkflowStage, "applied" | "cv_ready">;
};

export type JobMaterialEntry = {
  id: string;
  label: string;
  body: string;
  helperText?: string;
  sourceEvidenceIds?: string[];
};

export type JobMaterialDraft = {
  id: string;
  jobId: string;
  workspace: MaterialWorkspace;
  title: string;
  summary: string;
  status: MaterialDraftStatus;
  updatedAt: string;
  entries: JobMaterialEntry[];
  checklist: string[];
  evidenceIds: string[];
  generationMode: "grounded_only" | "allow_adjacency";
  generationNotes: string[];
  lastGeneratedAt: string | null;
  recommendedUse: string;
};
