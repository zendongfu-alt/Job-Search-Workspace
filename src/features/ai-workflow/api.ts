import type { DraftSection } from "@/features/cv-studio/types";
import type { Job, ResumeVersion } from "@/types";
import type {
  ApplyActionResult,
  ApplySuggestionsInput,
  CvSuggestion,
  DraftPatch,
  GenerateMaterialDraftInput,
  JobAnalysis,
  MarkReadyInput,
  SaveMaterialDraftInput,
  SaveCvVersionInput,
  UpdateApplicationInput,
  WorkspaceState,
} from "@/features/ai-workflow/types";
import type { JobMaterialDraft, MaterialWorkspace } from "@/types";

const API_BASE =
  typeof window !== "undefined" && window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:8787/api"
    : "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload as T;
}

export function getWorkspaceState() {
  return request<{ workspace: WorkspaceState }>("/workspace");
}

export function getJobAnalysis(jobId: string, jobSnapshot: Job) {
  return request<{ analysis: JobAnalysis }>("/ai/job-analysis", {
    method: "POST",
    body: JSON.stringify({ jobId, jobSnapshot }),
  });
}

export function getCvSuggestions(jobId: string, jobSnapshot: Job, relatedVersion: ResumeVersion | null, mode: "grounded_only" | "allow_adjacency") {
  return request<{ suggestions: CvSuggestion[] }>("/ai/cv-suggestions", {
    method: "POST",
    body: JSON.stringify({ jobId, jobSnapshot, mode, relatedVersion }),
  });
}

export function applySuggestions(input: ApplySuggestionsInput) {
  return request<{ patches: DraftPatch[]; updatedDraftSections: DraftSection[] }>("/ai/apply-suggestions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function saveCvVersion(input: SaveCvVersionInput) {
  return request<{ version: ResumeVersion; workspace: WorkspaceState }>("/cv-versions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function markJobReady(input: MarkReadyInput) {
  return request<{ job: Job; version: ResumeVersion; workspace: WorkspaceState }>(`/jobs/${input.jobId}/mark-ready`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function applyToJob(jobId: string, jobSnapshot: Job) {
  return request<{ result: ApplyActionResult; workspace: WorkspaceState }>(`/jobs/${jobId}/apply`, {
    method: "POST",
    body: JSON.stringify({ jobSnapshot, sourceUrl: jobSnapshot.originalUrl }),
  });
}

export function updateApplicationStatus(input: UpdateApplicationInput) {
  return request<{ workspace: WorkspaceState }>(`/applications/${input.applicationId}/status`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getJobMaterials(jobId: string, jobSnapshot?: Job) {
  return request<{ drafts: JobMaterialDraft[] }>(`/jobs/${jobId}/materials/bootstrap`, {
    method: "POST",
    body: JSON.stringify({ jobSnapshot }),
  });
}

export async function getJobMaterialDraft(jobId: string, workspace: MaterialWorkspace, jobSnapshot?: Job) {
  const response = await getJobMaterials(jobId, jobSnapshot);
  return {
    draft: response.drafts.find((draft) => draft.workspace === workspace) as JobMaterialDraft,
  };
}

export function saveJobMaterialDraft(input: SaveMaterialDraftInput) {
  return request<{ draft: JobMaterialDraft; workspace: WorkspaceState }>(
    `/jobs/${input.jobId}/materials/${input.workspace}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function generateJobMaterialDraft(input: GenerateMaterialDraftInput) {
  return request<{ draft: JobMaterialDraft; workspace: WorkspaceState }>(
    `/jobs/${input.jobId}/materials/${input.workspace}/generate`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}
