/* eslint-disable react-refresh/only-export-components */
import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applications as initialApplications,
  resumeVersions as initialResumeVersions,
} from "@/data/mockData";
import * as aiWorkflowApi from "@/features/ai-workflow/api";
import type { JobAnalysis, WorkspaceState } from "@/features/ai-workflow/types";
import { useEmailImport } from "@/features/email-import/hooks/use-email-import";
import { buildJobCvAnalysis, type JobCvAnalysis } from "@/features/workspace/workflow-engine";
import type {
  Application,
  ApplicationStatus,
  Job,
  JobMaterialDraft,
  MaterialDraftStatus,
  MaterialWorkspace,
  ResumeVersion,
} from "@/types";

type SaveVersionInput = {
  jobId: string;
  name: string;
  acceptedChanges: string[];
  keywords: string[];
  note: string;
  readiness?: ResumeVersion["readiness"];
  sections?: Record<string, string[]>;
  workflowStage?: ResumeVersion["workflowStage"];
};

type WorkspaceContextValue = {
  applications: Application[];
  jobs: Job[];
  materialDrafts: JobMaterialDraft[];
  resumeVersions: ResumeVersion[];
  workspaceLoading: boolean;
  getRelatedVersion: (job: Job) => ResumeVersion | null;
  getApplicationsForJob: (jobId: string) => Application[];
  getMaterialDraft: (
    jobId: string,
    workspace: MaterialWorkspace,
  ) => JobMaterialDraft | null;
  getJobAnalysis: (job: Job) => JobCvAnalysis;
  refreshJobAnalysis: (job: Job) => Promise<JobAnalysis>;
  refreshWorkspace: () => Promise<void>;
  ensureMaterialsForJob: (jobId: string) => Promise<JobMaterialDraft[]>;
  generateMaterialDraft: (
    jobId: string,
    workspace: MaterialWorkspace,
    mode: "grounded_only" | "allow_adjacency",
  ) => Promise<JobMaterialDraft>;
  saveCvVersion: (input: SaveVersionInput) => Promise<ResumeVersion>;
  saveMaterialDraft: (
    jobId: string,
    workspace: MaterialWorkspace,
    input: {
      checklist?: JobMaterialDraft["checklist"];
      evidenceIds?: string[];
      entries: JobMaterialDraft["entries"];
      generationMode?: JobMaterialDraft["generationMode"];
      generationNotes?: string[];
      lastGeneratedAt?: string | null;
      recommendedUse?: string;
      status: MaterialDraftStatus;
      summary: string;
      title: string;
    },
  ) => Promise<JobMaterialDraft>;
  markCvReady: (
    jobId: string,
    versionName: string,
    acceptedChanges: string[],
    keywords: string[],
    sections?: Record<string, string[]>,
  ) => Promise<ResumeVersion>;
  applyToJob: (jobId: string) => Promise<Application | null>;
  updateApplication: (
    applicationId: string,
    input: {
      followUpDate: string | null;
      lastInteraction: string | null;
      nextAction: string;
      notes: string;
      packageSummary: string;
      status: ApplicationStatus;
    },
  ) => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function toAnalysis(job: Job, analysis: JobAnalysis | undefined, relatedVersion: ResumeVersion | null) {
  if (!analysis) {
    return buildJobCvAnalysis(job, relatedVersion);
  }

  return {
    automationReady: analysis.automationReady ?? false,
    comparisonSummary: analysis.comparisonSummary,
    cvStrengths: analysis.strengths,
    cvUpdateSuggestions: analysis.cvUpdateSuggestions ?? [],
    matchedSkills: analysis.matchedSkills,
    missingSkills: analysis.missingSkills,
    recommendationLabel: analysis.recommendationLabel,
    recommendationReason: analysis.recommendationReason,
    worthApplying: analysis.worthApplying,
  } satisfies JobCvAnalysis;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { allJobs } = useEmailImport();
  const [resumeVersions, setResumeVersions] = useState<ResumeVersion[]>(initialResumeVersions);
  const [applications, setApplications] = useState<Application[]>(initialApplications);
  const [materialDrafts, setMaterialDrafts] = useState<JobMaterialDraft[]>([]);
  const [jobOverrides, setJobOverrides] = useState<Record<string, Partial<Job>>>({});
  const [analysisByJob, setAnalysisByJob] = useState<Record<string, JobAnalysis>>({});
  const [workspaceLoading, setWorkspaceLoading] = useState(true);

  const jobs = useMemo(
    () => allJobs.map((job) => ({ ...job, ...(jobOverrides[job.id] ?? {}) })),
    [allJobs, jobOverrides],
  );

  const applyWorkspaceState = (workspace: WorkspaceState) => {
    setApplications(workspace.applications);
    setJobOverrides(workspace.jobOverrides);
    setMaterialDrafts(workspace.materialDrafts ?? []);
    setResumeVersions(workspace.resumeVersions);
  };

  const refreshWorkspace = useCallback(async () => {
    try {
      const response = await aiWorkflowApi.getWorkspaceState();
      applyWorkspaceState(response.workspace);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const getRelatedVersion = useMemo(
    () => (job: Job) =>
      resumeVersions.find((version) => version.id === job.linkedResumeVersionId) ??
      resumeVersions.find((version) => version.linkedJobIds.includes(job.id)) ??
      null,
    [resumeVersions],
  );

  useEffect(() => {
    if (jobs.length === 0) return;
    void Promise.allSettled(
      jobs.slice(0, 8).map(async (job) => {
        const response = await aiWorkflowApi.getJobAnalysis(job.id, job);
        setAnalysisByJob((current) => ({ ...current, [job.id]: response.analysis }));
      }),
    );
  }, [jobs]);

  const getApplicationsForJob = useMemo(
    () => (jobId: string) => applications.filter((application) => application.jobId === jobId),
    [applications],
  );

  const getMaterialDraft = useMemo(
    () => (jobId: string, workspace: MaterialWorkspace) =>
      materialDrafts.find(
        (draft) => draft.jobId === jobId && draft.workspace === workspace,
      ) ?? null,
    [materialDrafts],
  );

  const getJobAnalysis = useMemo(
    () => (job: Job) => toAnalysis(job, analysisByJob[job.id], getRelatedVersion(job)),
    [analysisByJob, getRelatedVersion],
  );

  const refreshJobAnalysis = async (job: Job) => {
    const response = await aiWorkflowApi.getJobAnalysis(job.id, job);
    setAnalysisByJob((current) => ({ ...current, [job.id]: response.analysis }));
    return response.analysis;
  };

  const ensureMaterialsForJob = useCallback(async (jobId: string) => {
    const job = jobs.find((item) => item.id === jobId);
    const response = await aiWorkflowApi.getJobMaterials(jobId, job);
    setMaterialDrafts((current) => {
      const retained = current.filter((draft) => draft.jobId !== jobId);
      return [...retained, ...response.drafts];
    });
    return response.drafts;
  }, [jobs]);

  const generateMaterialDraft = useCallback(async (
    jobId: string,
    workspace: MaterialWorkspace,
    mode: "grounded_only" | "allow_adjacency",
  ) => {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) {
      throw new Error("Job not found for material generation.");
    }

    const response = await aiWorkflowApi.generateJobMaterialDraft({
      jobId,
      jobSnapshot: job,
      mode,
      workspace,
    });
    applyWorkspaceState(response.workspace);
    return response.draft;
  }, [jobs]);

  const saveCvVersion = async (input: SaveVersionInput) => {
    const job = jobs.find((item) => item.id === input.jobId);
    if (!job) {
      throw new Error("Job not found for CV save.");
    }

    const response = await aiWorkflowApi.saveCvVersion({
      acceptedChanges: input.acceptedChanges,
      jobId: input.jobId,
      jobSnapshot: job,
      keywords: input.keywords,
      name: input.name,
      note: input.note,
      sections: input.sections,
    });
    applyWorkspaceState(response.workspace);
    return response.version;
  };

  const saveMaterialDraft = useCallback(async (
    jobId: string,
    workspace: MaterialWorkspace,
    input: {
      checklist?: JobMaterialDraft["checklist"];
      evidenceIds?: string[];
      entries: JobMaterialDraft["entries"];
      generationMode?: JobMaterialDraft["generationMode"];
      generationNotes?: string[];
      lastGeneratedAt?: string | null;
      recommendedUse?: string;
      status: MaterialDraftStatus;
      summary: string;
      title: string;
    },
  ) => {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) {
      throw new Error("Job not found for material save.");
    }

    const response = await aiWorkflowApi.saveJobMaterialDraft({
      checklist: input.checklist,
      evidenceIds: input.evidenceIds,
      entries: input.entries,
      generationMode: input.generationMode,
      generationNotes: input.generationNotes,
      jobId,
      jobSnapshot: job,
      lastGeneratedAt: input.lastGeneratedAt,
      recommendedUse: input.recommendedUse,
      status: input.status,
      summary: input.summary,
      title: input.title,
      workspace,
    });
    applyWorkspaceState(response.workspace);
    return response.draft;
  }, [jobs]);

  const markCvReady = async (
    jobId: string,
    versionName: string,
    acceptedChanges: string[],
    keywords: string[],
    sections?: Record<string, string[]>,
  ) => {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) {
      throw new Error("Job not found for CV ready transition.");
    }

    const response = await aiWorkflowApi.markJobReady({
      acceptedChanges,
      jobId,
      jobSnapshot: job,
      keywords,
      sections,
      versionName,
    });
    applyWorkspaceState(response.workspace);
    return response.version;
  };

  const applyToJob = async (jobId: string) => {
    const job = jobs.find((item) => item.id === jobId);
    if (!job) return null;

    const response = await aiWorkflowApi.applyToJob(jobId, job);
    applyWorkspaceState(response.workspace);
    return (
      response.workspace.applications.find(
        (application) => application.id === response.result.applicationId,
      ) ?? null
    );
  };

  const updateApplication = async (
    applicationId: string,
    input: {
      followUpDate: string | null;
      lastInteraction: string | null;
      nextAction: string;
      notes: string;
      packageSummary: string;
      status: ApplicationStatus;
    },
  ) => {
    const response = await aiWorkflowApi.updateApplicationStatus({
      applicationId,
      ...input,
    });
    applyWorkspaceState(response.workspace);
  };

  const value: WorkspaceContextValue = {
    applications,
    jobs,
    materialDrafts,
    resumeVersions,
    workspaceLoading,
    getRelatedVersion,
    getApplicationsForJob,
    getMaterialDraft,
    getJobAnalysis,
    refreshJobAnalysis,
    refreshWorkspace,
    ensureMaterialsForJob,
    generateMaterialDraft,
    saveCvVersion,
    saveMaterialDraft,
    markCvReady,
    applyToJob,
    updateApplication,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within WorkspaceProvider.");
  }
  return context;
}
