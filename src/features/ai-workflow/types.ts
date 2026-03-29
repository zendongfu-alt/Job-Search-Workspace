import type { DraftSection, StudioSuggestion } from "@/features/cv-studio/types";
import type { Application, Job, JobMaterialDraft, MaterialDraftStatus, MaterialWorkspace, ResumeVersion } from "@/types";

export type JobAnalysis = {
  jobId: string;
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  risks: string[];
  worthApplying: "strong_yes" | "conditional_yes" | "hold";
  recommendationLabel: string;
  recommendationReason: string;
  comparisonSummary: string;
  cvUpdateSuggestions?: string[];
  automationReady?: boolean;
};

export type CvSuggestion = StudioSuggestion & {
  jobId: string;
};

export type DraftPatch = {
  section: "summary" | "skills" | "experience" | "impact";
  before?: string;
  after: string;
  suggestionIds: string[];
};

export type WorkspaceState = {
  applications: Application[];
  jobOverrides: Record<string, Partial<Job>>;
  materialDrafts: JobMaterialDraft[];
  resumeVersions: ResumeVersion[];
};

export type ApplyActionResult = {
  jobId: string;
  applicationId: string;
  appliedAt: string;
  status: Application["status"];
};

export type UpdateApplicationInput = {
  applicationId: string;
  followUpDate: string | null;
  lastInteraction: string | null;
  nextAction: string;
  notes: string;
  packageSummary: string;
  status: Application["status"];
};

export type SaveCvVersionInput = {
  acceptedChanges: string[];
  jobId?: string;
  jobSnapshot?: Job;
  keywords: string[];
  name: string;
  note: string;
  sections?: Record<string, string[]>;
};

export type MarkReadyInput = {
  acceptedChanges: string[];
  jobId: string;
  jobSnapshot: Job;
  keywords: string[];
  sections?: Record<string, string[]>;
  versionName: string;
};

export type ApplySuggestionsInput = {
  currentDraftSections: DraftSection[];
  jobId: string;
  jobSnapshot: Job;
  mode: "grounded_only" | "allow_adjacency";
  suggestionIds: string[];
};

export type SaveMaterialDraftInput = {
  checklist?: JobMaterialDraft["checklist"];
  evidenceIds?: string[];
  entries: JobMaterialDraft["entries"];
  generationMode?: JobMaterialDraft["generationMode"];
  generationNotes?: JobMaterialDraft["generationNotes"];
  jobId: string;
  jobSnapshot?: Job;
  lastGeneratedAt?: string | null;
  recommendedUse?: string;
  status: MaterialDraftStatus;
  summary: string;
  title: string;
  workspace: MaterialWorkspace;
};

export type GenerateMaterialDraftInput = {
  jobId: string;
  jobSnapshot?: Job;
  mode: "grounded_only" | "allow_adjacency";
  workspace: MaterialWorkspace;
};
