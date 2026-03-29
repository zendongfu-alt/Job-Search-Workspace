import type { Job, ResumeVersion } from "@/types";

export type StudioTab = "role-context" | "ai-collaboration" | "working-draft";
export type DraftSectionKey = "summary" | "skills" | "experience" | "impact";
export type SuggestionDecision = "accepted" | "dismissed";
export type SuggestionConfidence = "grounded" | "adjacent" | "weak";
export type CollaborationMode = "grounded_only" | "allow_adjacency";

export type CvEvidenceItem = {
  id: string;
  source: "cv" | "experience_library" | "resume_version";
  title: string;
  company?: string;
  timeframe?: string;
  bullet: string;
  tags: string[];
};

export type SuggestionEvidenceLink = {
  evidenceId: string;
  reason: string;
};

export type StudioSuggestion = {
  id: string;
  section: DraftSectionKey;
  type: string;
  priority: "featured" | "high" | "supporting";
  lane: "high_impact" | "role_fit" | "polish";
  title: string;
  rationale: string;
  suggestedText: string;
  editPrompt: string;
  changeLabel: string;
  confidence: SuggestionConfidence;
  evidenceLinks: SuggestionEvidenceLink[];
};

export type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

export type DraftChangeRecord = {
  id: string;
  section: DraftSectionKey;
  status: "proposed" | "accepted" | "dismissed";
  before?: string;
  after: string;
  evidenceLinks: SuggestionEvidenceLink[];
  label: string;
};

export type DraftSection = {
  key: DraftSectionKey;
  title: string;
  current: string[];
  base: string[];
  changed: boolean;
  changes: DraftChangeRecord[];
};

export type LiveDraft = {
  summary: string;
  baseSummary: string;
  keySkills: string[];
  baseKeySkills: string[];
  selectedBullets: string[];
  baseBullets: string[];
  selectedImpact: string[];
  baseImpact: string[];
  sectionOrder: string[];
  acceptedChanges: DraftChangeRecord[];
  recentActivity: string[];
};

export type StudioJobContext = {
  job: Job;
  relatedVersion: ResumeVersion;
  evidence: CvEvidenceItem[];
};
