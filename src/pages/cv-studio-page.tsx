import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  FileStack,
  FolderGit2,
  MessageSquareText,
  PencilLine,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  SplitSquareVertical,
  Waypoints,
  X,
} from "lucide-react";
import { candidateProfile } from "@/data/mockData";
import * as aiWorkflowApi from "@/features/ai-workflow/api";
import { useCvSuggestions } from "@/features/ai-workflow/hooks";
import { EmailOriginCard } from "@/features/email-import/components/email-origin-card";
import { useEmailImport } from "@/features/email-import/hooks/use-email-import";
import {
  getImportConfidence,
  getImportConfidenceActionGuidance,
  getImportConfidenceWorkspacePosture,
  isRoleReviewRequired,
} from "@/features/email-import/workflow";
import { useWorkspace } from "@/features/workspace/use-workspace";
import {
  buildAssistantReply,
  buildDraftSections,
  buildLiveDraft,
  createStudioMessages,
  deriveDirective,
  getDefaultStudioTab,
  getEvidenceMeta,
  getStudioEvidence,
  getStudioSuggestions,
  isStudioTab,
  studioPromptPresets,
} from "@/features/cv-studio/studio-engine";
import type {
  ChatMessage,
  CollaborationMode,
  CvEvidenceItem,
  DraftSection,
  DraftSectionKey,
  DraftChangeRecord,
  StudioSuggestion,
  StudioTab,
  SuggestionDecision,
} from "@/features/cv-studio/types";
import type { ImportedEmail } from "@/features/email-import/types";
import type { ImportConfidence, Job, ResumeVersion } from "@/types";
import { formatDate, formatShortDate, percent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ImportConfidenceBadge,
  PriorityBadge,
  WorkflowStageBadge,
} from "@/components/shared/badges";

const studioTabs: Array<{
  id: StudioTab;
  label: string;
  description: string;
  icon: typeof FileStack;
}> = [
  {
    id: "role-context",
    label: "Role Context",
    description: "Briefing, source evidence, and baseline CV context.",
    icon: FileStack,
  },
  {
    id: "ai-collaboration",
    label: "AI Collaboration",
    description: "Evidence-backed suggestions and live collaboration direction.",
    icon: MessageSquareText,
  },
  {
    id: "working-draft",
    label: "Working Draft",
    description: "Candidate-controlled draft review and final readiness decisions.",
    icon: ClipboardCheck,
  },
];

const sectionPrompts: Record<DraftSectionKey, string> = {
  summary:
    "Rewrite the professional summary with stronger role fit, but keep every claim grounded in my CV evidence.",
  skills:
    "Refine the visible skills layer to better match the role while staying grounded in my existing evidence.",
  experience:
    "Revise the selected experience for a stronger architecture leadership and role-fit tone, staying grounded in my actual work.",
  impact:
    "Tighten the selected impact statements so the outcomes align more closely with the role brief without overstating my scope.",
};

export function CvStudioPage() {
  const { getImportedEmailForJob } = useEmailImport();
  const {
    getJobAnalysis,
    getRelatedVersion,
    jobs,
    markCvReady,
    resumeVersions,
    saveCvVersion,
  } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const [versionNameByJob, setVersionNameByJob] = useState<Record<string, string>>({});
  const [decisionsByJob, setDecisionsByJob] = useState<
    Record<string, Record<string, SuggestionDecision>>
  >({});
  const [directivesByJob, setDirectivesByJob] = useState<Record<string, string[]>>({});
  const [messagesByJob, setMessagesByJob] = useState<Record<string, ChatMessage[]>>({});
  const [composerByJob, setComposerByJob] = useState<Record<string, string>>({});
  const [compareSectionByJob, setCompareSectionByJob] = useState<
    Record<string, DraftSectionKey | null>
  >({});
  const [collapsedSectionsByJob, setCollapsedSectionsByJob] = useState<
    Record<string, DraftSectionKey[]>
  >({});
  const [modeByJob, setModeByJob] = useState<Record<string, CollaborationMode>>({});
  const [draftSectionsByJob, setDraftSectionsByJob] = useState<Record<string, DraftSection[]>>({});
  const [applyingByJob, setApplyingByJob] = useState<Record<string, boolean>>({});

  const defaultJob = useMemo(() => {
    return (
      jobs.find((job) => {
        const email = getImportedEmailForJob(job);
        return !isRoleReviewRequired(job, email) && job.workflowStage !== "applied";
      }) ?? jobs[0]
    );
  }, [getImportedEmailForJob, jobs]);

  const selectedJob = useMemo(() => {
    const requestedJob = searchParams.get("job");
    return jobs.find((job) => job.id === requestedJob) ?? defaultJob;
  }, [defaultJob, jobs, searchParams]);

  const relatedVersion = useMemo(() => {
    return getRelatedVersion(selectedJob) ?? resumeVersions[0];
  }, [getRelatedVersion, resumeVersions, selectedJob]);

  const selectedEmail = useMemo(
    () => getImportedEmailForJob(selectedJob),
    [getImportedEmailForJob, selectedJob],
  );
  const selectedNeedsReview = useMemo(
    () => isRoleReviewRequired(selectedJob, selectedEmail),
    [selectedEmail, selectedJob],
  );
  const selectedConfidence = useMemo(
    () => getImportConfidence(selectedJob, selectedEmail),
    [selectedEmail, selectedJob],
  );
  const analysis = useMemo(() => getJobAnalysis(selectedJob), [getJobAnalysis, selectedJob]);
  const selectedEvidence = useMemo(
    () => getStudioEvidence(selectedJob, relatedVersion),
    [relatedVersion, selectedJob],
  );

  const defaultMode: CollaborationMode = selectedNeedsReview ? "grounded_only" : "allow_adjacency";
  const collaborationMode = modeByJob[selectedJob.id] ?? defaultMode;
  const {
    suggestions: backendSuggestions,
  } = useCvSuggestions(
    selectedJob,
    relatedVersion,
    collaborationMode,
    !selectedNeedsReview,
  );
  const allSuggestions = useMemo(
    () =>
      backendSuggestions.length > 0
        ? backendSuggestions
        : getStudioSuggestions(selectedJob, relatedVersion),
    [backendSuggestions, relatedVersion, selectedJob],
  );
  const visibleSuggestions = useMemo(() => {
    if (collaborationMode === "grounded_only") {
      return allSuggestions.filter((suggestion) => suggestion.confidence !== "adjacent");
    }
    return allSuggestions;
  }, [allSuggestions, collaborationMode]);

  const decisions = useMemo(
    () => decisionsByJob[selectedJob.id] ?? {},
    [decisionsByJob, selectedJob.id],
  );
  const directives = useMemo(
    () => directivesByJob[selectedJob.id] ?? [],
    [directivesByJob, selectedJob.id],
  );
  const messages =
    messagesByJob[selectedJob.id] ??
    createStudioMessages(selectedJob.company, collaborationMode, selectedNeedsReview);
  const composer = composerByJob[selectedJob.id] ?? "";
  const compareSection = compareSectionByJob[selectedJob.id] ?? null;
  const collapsedSections = collapsedSectionsByJob[selectedJob.id] ?? [];

  const liveDraft = useMemo(
    () =>
      buildLiveDraft({
        decisions,
        directives,
        job: selectedJob,
        mode: collaborationMode,
        suggestions: allSuggestions,
      }),
    [allSuggestions, collaborationMode, decisions, directives, selectedJob],
  );

  const fallbackDraftSections = useMemo(() => buildDraftSections(liveDraft), [liveDraft]);
  const draftSections = draftSectionsByJob[selectedJob.id] ?? fallbackDraftSections;
  const acceptedChanges = useMemo(
    () => draftSections.flatMap((section) => section.changes ?? []),
    [draftSections],
  );
  const acceptedCount = acceptedChanges.length;
  const pendingCount = visibleSuggestions.filter((suggestion) => !decisions[suggestion.id]).length;
  const changedSections = draftSections.filter((section) => section.changed).length;
  const featuredSuggestion =
    visibleSuggestions.find((suggestion) => suggestion.priority === "featured") ??
    visibleSuggestions[0] ??
    null;
  const queuedSuggestions = visibleSuggestions.filter(
    (suggestion) => suggestion.id !== featuredSuggestion?.id,
  );
  const highImpactSuggestions = queuedSuggestions.filter(
    (suggestion) => suggestion.lane === "high_impact",
  );
  const roleFitSuggestions = queuedSuggestions.filter(
    (suggestion) => suggestion.lane === "role_fit",
  );
  const polishSuggestions = queuedSuggestions.filter(
    (suggestion) => suggestion.lane === "polish",
  );

  const defaultTab = getDefaultStudioTab(selectedJob.workflowStage);
  const requestedTab = isStudioTab(searchParams.get("tab"))
    ? (searchParams.get("tab") as StudioTab)
    : defaultTab;
  const activeTab: StudioTab =
    selectedNeedsReview && requestedTab !== "role-context" ? "role-context" : requestedTab;
  const versionName =
    versionNameByJob[selectedJob.id] ??
    `${selectedJob.company} ${selectedJob.title} Collaborative Draft`;

  const setStudioTab = (tab: StudioTab) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("job", selectedJob.id);
    nextParams.set("tab", tab);
    setSearchParams(nextParams, { replace: true });
  };

  const setComposer = (value: string) => {
    setComposerByJob((current) => ({ ...current, [selectedJob.id]: value }));
  };

  const setDecision = (suggestionId: string, decision: SuggestionDecision) => {
    setDecisionsByJob((current) => ({
      ...current,
      [selectedJob.id]: {
        ...(current[selectedJob.id] ?? {}),
        [suggestionId]: decision,
      },
    }));
  };

  const applySuggestionIds = async (suggestionIds: string[]) => {
    if (suggestionIds.length === 0) return;
    setApplyingByJob((current) => ({ ...current, [selectedJob.id]: true }));
    try {
      const response = await aiWorkflowApi.applySuggestions({
        currentDraftSections: draftSections,
        jobId: selectedJob.id,
        jobSnapshot: selectedJob,
        mode: collaborationMode,
        suggestionIds,
      });
      setDraftSectionsByJob((current) => ({
        ...current,
        [selectedJob.id]: response.updatedDraftSections,
      }));
      setDecisionsByJob((current) => ({
        ...current,
        [selectedJob.id]: {
          ...(current[selectedJob.id] ?? {}),
          ...Object.fromEntries(suggestionIds.map((suggestionId) => [suggestionId, "accepted"])),
        },
      }));
    } finally {
      setApplyingByJob((current) => ({ ...current, [selectedJob.id]: false }));
    }
  };

  const handleSuggestionEdit = (suggestion: StudioSuggestion) => {
    setComposer(suggestion.editPrompt);
    setStudioTab("ai-collaboration");
  };

  const handleSendPrompt = () => {
    const nextPrompt = composer.trim();
    if (!nextPrompt) return;
    const reply = buildAssistantReply(nextPrompt, selectedJob.company, collaborationMode);
    const nextDirective = deriveDirective(nextPrompt);

    setMessagesByJob((current) => ({
      ...current,
      [selectedJob.id]: [
        ...(current[selectedJob.id] ??
          createStudioMessages(selectedJob.company, collaborationMode, selectedNeedsReview)),
        { id: `user-${Date.now()}`, role: "user", content: nextPrompt },
        { id: `assistant-${Date.now() + 1}`, role: "assistant", content: reply },
      ],
    }));
    setDirectivesByJob((current) => ({
      ...current,
      [selectedJob.id]: [nextDirective, ...(current[selectedJob.id] ?? [])].slice(0, 4),
    }));
    setComposer("");
  };

  const handleAcceptGrounded = () => {
    const groundedSuggestions = visibleSuggestions.filter(
      (suggestion) => suggestion.confidence === "grounded",
    );
    if (groundedSuggestions.length === 0) return;
    void applySuggestionIds(groundedSuggestions.map((suggestion) => suggestion.id));
  };

  const handleToggleCompare = (section: DraftSectionKey) => {
    setCompareSectionByJob((current) => ({
      ...current,
      [selectedJob.id]: current[selectedJob.id] === section ? null : section,
    }));
  };

  const handleToggleCollapse = (section: DraftSectionKey) => {
    setCollapsedSectionsByJob((current) => {
      const currentSections = current[selectedJob.id] ?? [];
      const nextSections = currentSections.includes(section)
        ? currentSections.filter((item) => item !== section)
        : [...currentSections, section];
      return { ...current, [selectedJob.id]: nextSections };
    });
  };

  const handleRestoreSection = (section: DraftSectionKey) => {
    const suggestionIds = allSuggestions
      .filter((suggestion) => suggestion.section === section)
      .map((suggestion) => suggestion.id);
    setDecisionsByJob((current) => {
      const nextJobDecisions = { ...(current[selectedJob.id] ?? {}) };
      for (const suggestionId of suggestionIds) delete nextJobDecisions[suggestionId];
      return { ...current, [selectedJob.id]: nextJobDecisions };
    });
    setDraftSectionsByJob((current) => {
      const nextSections = current[selectedJob.id];
      if (!nextSections) return current;
      const reverted = nextSections.map((item) =>
        item.key === section
          ? {
              ...item,
              changed: false,
              changes: [],
              current: [...item.base],
            }
          : item,
      );
      return { ...current, [selectedJob.id]: reverted };
    });
  };

  const handleReviseSection = (section: DraftSectionKey) => {
    setComposer(sectionPrompts[section]);
    setStudioTab("ai-collaboration");
  };

  const acceptedChangeLabels = acceptedChanges.map((item) => item.label);
  const versionKeywords = Array.from(
    new Set([...selectedJob.keySkills, ...relatedVersion.keywords, ...selectedJob.requiredSkills.slice(0, 3)]),
  );
  const sectionPayload = useMemo(
    () =>
      Object.fromEntries(draftSections.map((section) => [section.key, section.current])) as Record<
        string,
        string[]
      >,
    [draftSections],
  );

  const handleSaveVersion = () => {
    void saveCvVersion({
      jobId: selectedJob.id,
      name: versionName,
      acceptedChanges: acceptedChangeLabels,
      keywords: versionKeywords,
      note: "Saved from AI CV Studio after review and draft refinement.",
      sections: sectionPayload,
    });
  };

  const handleMarkReady = () => {
    void markCvReady(selectedJob.id, versionName, acceptedChangeLabels, versionKeywords, sectionPayload);
  };

  const openTab = (tab: StudioTab) => {
    if (selectedNeedsReview && tab !== "role-context") return;
    setStudioTab(tab);
  };

  const summarySection = draftSections.find((section) => section.key === "summary");
  const experienceSection = draftSections.find((section) => section.key === "experience");
  const jobKeywords = [...selectedJob.keySkills, ...selectedJob.requiredSkills]
    .filter((item, index, items) => items.indexOf(item) === index)
    .slice(0, 4);

  return (
    <>
      <div className="hidden">
        <aside className="border-r border-[#e7ecf2] bg-[#eef2f5] p-10">
          <div className="executive-kicker">Target Role</div>
          <div className="mt-4 font-display text-[46px] font-extrabold leading-[0.96] tracking-[-0.07em] text-[#0a2627]">
            {selectedJob.title}
          </div>
          <div className="mt-3 text-[16px] text-[#4f6178]">{selectedJob.company}</div>

          <div className="mt-12 executive-panel p-6 shadow-none">
            <div className="flex items-center justify-between">
              <div className="text-[17px] font-semibold text-[#132d43]">Match Score</div>
              <div className="font-display text-[22px] font-bold tracking-[-0.04em] text-[#0f8a52]">
                {percent(selectedJob.matchScore)}
              </div>
            </div>
            <div className="mt-5 h-3 rounded-full bg-[#dce3ea]">
              <div
                className="h-3 rounded-full bg-[#0f8a52]"
                style={{ width: `${selectedJob.matchScore}%` }}
              />
            </div>
            <div className="mt-4 text-sm leading-7 text-[#5d7088]">
              {analysis?.recommendationReason ?? selectedJob.recommendedNextAction}
            </div>
          </div>

          <div className="mt-10">
            <div className="executive-kicker">Current Posture</div>
            <div className="mt-5 space-y-3">
              <div className="rounded-[18px] border border-[#c9e6d2] bg-[#e9f6ee] px-4 py-4 text-[15px] text-[#0f5a57]">
                Recommended keywords found
              </div>
              <div className="rounded-[18px] border border-[#f2c4c1] bg-[#fdf0ee] px-4 py-4 text-[15px] text-[#cf3f37]">
                {selectedNeedsReview
                  ? getImportConfidenceActionGuidance(selectedConfidence)
                  : analysis?.missingSkills[0] ?? "No high-risk gap identified."}
              </div>
            </div>
          </div>

          <div className="mt-10">
            <div className="executive-kicker">Job Keywords</div>
            <div className="mt-5 flex flex-wrap gap-3">
              {jobKeywords.map((keyword) => (
                <div
                  className="rounded-full bg-white px-4 py-2 text-[14px] font-medium text-[#173247]"
                  key={keyword}
                >
                  {keyword}
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section className="p-10">
          <div className="flex items-start justify-between gap-6">
            <div>
              <div className="text-[14px] text-[#53667e]">Document: {relatedVersion.name}</div>
              <div className="mt-2 font-display text-[56px] font-extrabold leading-[0.94] tracking-[-0.08em] text-[#0a2627]">
                CV - Tailor Executive
              </div>
            </div>

            <div className="flex items-center gap-3 text-[#223a52]">
              <button className="rounded-full p-2 hover:bg-[#f3f6fa]" onClick={() => handleRestoreSection("summary")} type="button">
                <RotateCcw className="h-5 w-5" />
              </button>
              <button className="rounded-full p-2 hover:bg-[#f3f6fa]" onClick={() => handleReviseSection("summary")} type="button">
                <RefreshCw className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-10 border-t border-[#e7ecf2] pt-10">
            <div className="executive-kicker">Professional Summary</div>
            <div className="mt-6 executive-panel p-10 shadow-none">
              <div className="space-y-7 text-[18px] leading-[2] text-[#21364d]">
                {(summarySection?.current ?? []).map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>

              {featuredSuggestion ? (
                <div className="mt-8 rounded-[20px] border border-[#d2eadf] bg-[#f1faf6] px-5 py-5">
                  <div className="flex items-start gap-4">
                    <div className="text-[26px] text-[#0f5a57]">✦</div>
                    <div>
                      <div className="executive-kicker text-[#0f5a57]">AI Suggestion</div>
                      <div className="mt-2 text-[17px] italic leading-8 text-[#385166]">
                        "{featuredSuggestion.suggestedText}"
                      </div>
                      <button
                        className="mt-4 text-[16px] font-medium text-[#0f5a57]"
                        onClick={() => void applySuggestionIds([featuredSuggestion.id])}
                        type="button"
                      >
                        Apply Suggestion
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-12">
            <div className="executive-kicker">Professional Experience</div>
            <div className="mt-6 rounded-[22px] border border-[#eef2f6] bg-white px-10 py-8">
              <div className="flex items-start gap-5">
                <div className="mt-3 h-3 w-3 rounded-full bg-[#0f5a57]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-display text-[22px] font-bold tracking-[-0.04em] text-[#132d43]">
                        {candidateProfile.title}
                      </div>
                      <div className="mt-1 text-[16px] text-[#5f7289]">
                        {selectedJob.company} / {selectedJob.location}
                      </div>
                    </div>
                    <button
                      className="rounded-full p-2 text-[#74869d] hover:bg-[#f3f6fa]"
                      onClick={() => handleReviseSection("experience")}
                      type="button"
                    >
                      <PencilLine className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="mt-6 space-y-4 text-[18px] leading-[1.9] text-[#23394f]">
                    {(experienceSection?.current ?? []).slice(0, 3).map((line) => (
                      <div className="flex gap-4" key={line}>
                        <span className="mt-3 h-2 w-2 rounded-full bg-[#0f5a57]" />
                        <p>{line}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="border-l border-[#e7ecf2] bg-[#fafbfd] px-5 py-10">
          <div className="flex h-full flex-col items-center gap-5">
            {studioTabs.map((tab) => (
              <button
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-full transition-colors",
                  activeTab === tab.id ? "bg-[#0f5a57] text-white" : "text-[#50627b] hover:bg-[#eef3f8]",
                )}
                disabled={selectedNeedsReview && tab.id !== "role-context"}
                key={tab.id}
                onClick={() => openTab(tab.id)}
                type="button"
              >
                <tab.icon className="h-5 w-5" />
              </button>
            ))}
            <div className="my-2 h-px w-10 bg-[#e4eaf1]" />
            <button
              className="flex h-12 w-12 items-center justify-center rounded-full text-[#50627b] hover:bg-[#eef3f8]"
              onClick={handleSaveVersion}
              type="button"
            >
              <ExternalLink className="h-5 w-5" />
            </button>
            <button
              className="mt-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#0f5a57] text-white shadow-[0_12px_24px_rgba(15,90,87,0.18)]"
              onClick={handleMarkReady}
              type="button"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
        </aside>
      </div>

      <div className="space-y-6">
        <section className="surface-hero overflow-hidden p-5">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
            <div className="space-y-3">
              <div className="section-label">CV Workspace</div>
              <div className="space-y-2">
                <h1 className="page-title">AI CV Studio</h1>
                <p className="max-w-[780px] text-sm leading-6 text-ink-600">
                  Produce a job-specific CV version through role context, evidence-backed collaboration,
                  and a candidate-controlled working draft.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <WorkflowStageBadge stage={selectedJob.workflowStage} />
                <ImportConfidenceBadge confidence={selectedConfidence} />
                <PriorityBadge priority={selectedJob.priority} />
                <div className="rounded-full border border-ink-200/80 bg-ink-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                  {percent(selectedJob.matchScore)} match
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:min-w-[360px] xl:max-w-[420px]">
              <StatTile label="Target Role" value={selectedJob.title} />
              <StatTile label="Active Draft" value={relatedVersion.name} />
              <StatTile label="Accepted" value={`${acceptedCount} changes`} />
              <StatTile label="Pending" value={`${pendingCount} suggestions`} />
            </div>
          </div>

          {selectedNeedsReview ? (
            <div className="mt-5 rounded-[22px] border border-amber-600/15 bg-amber-100/70 px-4 py-4 text-sm leading-6 text-amber-600">
              This role is still in review. Collaboration and draft editing remain locked until the
              role is approved for CV work from Job Inbox or Job Detail.
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 lg:grid-cols-3">
            {studioTabs.map((tab) => (
              <StudioTabButton
                active={activeTab === tab.id}
                description={tab.description}
                disabled={selectedNeedsReview && tab.id !== "role-context"}
                icon={<tab.icon className="h-4 w-4" />}
                key={tab.id}
                label={tab.label}
                onClick={() => openTab(tab.id)}
              />
            ))}
          </div>
        </section>

        {activeTab === "role-context" ? (
          <RoleContextView
            analysis={analysis}
            evidence={selectedEvidence}
            relatedVersion={relatedVersion}
            resumeVersions={resumeVersions}
            selectedConfidence={selectedConfidence}
            selectedEmail={selectedEmail}
            selectedJob={selectedJob}
            selectedNeedsReview={selectedNeedsReview}
            setStudioTab={setStudioTab}
            versionName={versionName}
          />
        ) : null}

        {activeTab === "ai-collaboration" ? (
          <AiCollaborationView
            analysis={analysis}
            collaborationMode={collaborationMode}
            composer={composer}
            directives={directives}
            featuredSuggestion={featuredSuggestion}
            highImpactSuggestions={highImpactSuggestions}
            isApplying={applyingByJob[selectedJob.id] ?? false}
            messages={messages}
            onAcceptGrounded={handleAcceptGrounded}
            onAcceptSuggestion={(suggestionId) => {
              void applySuggestionIds([suggestionId]);
            }}
            onChangeMode={(mode) => {
              setModeByJob((current) => ({ ...current, [selectedJob.id]: mode }));
              setMessagesByJob((current) => ({
                ...current,
                [selectedJob.id]: createStudioMessages(selectedJob.company, mode, selectedNeedsReview),
              }));
            }}
            onComposerChange={setComposer}
            onEditSuggestion={handleSuggestionEdit}
            onPreset={setComposer}
            onSendPrompt={handleSendPrompt}
            onSetDecision={setDecision}
            polishSuggestions={polishSuggestions}
            roleFitSuggestions={roleFitSuggestions}
            selectedJob={selectedJob}
            selectedNeedsReview={selectedNeedsReview}
          />
        ) : null}

        {activeTab === "working-draft" ? (
          <WorkingDraftView
            acceptedCount={acceptedCount}
            changedSections={changedSections}
            collapsedSections={collapsedSections}
            compareSection={compareSection}
            draftSections={draftSections}
            recentAppliedChanges={acceptedChanges}
            onMarkReady={handleMarkReady}
            onOpenCollaboration={() => setStudioTab("ai-collaboration")}
            onRestoreSection={handleRestoreSection}
            onReviseSection={handleReviseSection}
            onSaveVersion={handleSaveVersion}
            onSetVersionName={(value) =>
              setVersionNameByJob((current) => ({ ...current, [selectedJob.id]: value }))
            }
            onToggleCollapse={handleToggleCollapse}
            onToggleCompare={handleToggleCompare}
            pendingCount={pendingCount}
            relatedVersion={relatedVersion}
            selectedConfidence={selectedConfidence}
            selectedEmail={selectedEmail}
            selectedJob={selectedJob}
            versionName={versionName}
          />
        ) : null}
      </div>
    </>
  );
}

function RoleContextView({
  analysis,
  evidence,
  relatedVersion,
  resumeVersions,
  selectedConfidence,
  selectedEmail,
  selectedJob,
  selectedNeedsReview,
  setStudioTab,
  versionName,
}: {
  analysis: ReturnType<typeof useWorkspace>["getJobAnalysis"] extends (job: Job) => infer TResult ? TResult : never;
  evidence: CvEvidenceItem[];
  relatedVersion: ResumeVersion;
  resumeVersions: ResumeVersion[];
  selectedConfidence: ImportConfidence;
  selectedEmail: ImportedEmail | null;
  selectedJob: Job;
  selectedNeedsReview: boolean;
  setStudioTab: (tab: StudioTab) => void;
  versionName: string;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_360px]">
      <div className="space-y-6">
        <section className="surface p-6 md:p-7">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
            <div className="space-y-3">
              <div className="section-label">CV Briefing</div>
              <div>
                <div className="font-display text-[28px] font-semibold tracking-[-0.05em] text-ink-950 md:text-[34px]">
                  {selectedJob.title}
                </div>
                <div className="mt-2 text-sm leading-6 text-ink-600">
                  {selectedJob.company} / {selectedJob.location} / {selectedJob.source}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <WorkflowStageBadge stage={selectedJob.workflowStage} />
                <PriorityBadge priority={selectedJob.priority} />
                <div className="rounded-full bg-ink-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-700">
                  Posted {formatShortDate(selectedJob.postedDate)}
                </div>
                <div className="rounded-full bg-accent-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800">
                  {percent(selectedJob.matchScore)} match
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:w-[340px]">
              <StatTile label="Active Draft" value={versionName} />
              <StatTile label="Source" value={selectedJob.source} />
              <StatTile label="Recommended Next Move" value={selectedJob.recommendedNextAction} />
              <StatTile label="Strongest Fit" value={selectedJob.strongestFitSignal} />
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <ContextCard label="Why surfaced" tone="accent" value={selectedJob.surfacedReason} />
            <ContextCard label="Key fit signal" tone="default" value={selectedJob.strongestFitSignal} />
            <ContextCard label="Worth applying" tone="default" value={analysis.recommendationLabel} />
          </div>

          <div className="mt-6 rounded-[22px] border border-white/90 bg-white/88 px-4 py-4 text-sm leading-6 text-ink-700">
            <div className="section-label">Studio posture</div>
            <div className="mt-2">{getImportConfidenceWorkspacePosture(selectedConfidence)}</div>
            {selectedJob.source === "Gmail Import" ? (
              <div className="mt-3 rounded-[18px] border border-amber-200/80 bg-amber-100/70 px-4 py-3 text-amber-700">
                {getImportConfidenceActionGuidance(selectedConfidence)}
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button disabled={selectedNeedsReview} onClick={() => setStudioTab("ai-collaboration")}>
              <Sparkles className="h-4 w-4" />
              {selectedNeedsReview ? "Review role first" : "Start CV Collaboration"}
            </Button>
            <Button
              disabled={selectedNeedsReview}
              onClick={() => setStudioTab("working-draft")}
              variant="outline"
            >
              <ClipboardCheck className="h-4 w-4" />
              Open Active Draft
            </Button>
            <Button asChild variant="ghost">
              <Link to={`/jobs/${selectedJob.id}`}>
                <ExternalLink className="h-4 w-4" />
                Review Role
              </Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="surface p-6">
            <div className="section-label">Fit Evidence</div>
            <div className="mt-5 grid gap-3">
              {evidence.length > 0 ? (
                evidence.slice(0, 4).map((item) => <EvidenceCard evidence={item} key={item.id} />)
              ) : (
                <div className="rounded-[20px] border border-ink-200/80 bg-ink-50/78 px-4 py-4 text-sm leading-6 text-ink-600">
                  No direct evidence pulled through yet. Review the role brief before applying broader
                  adjacency.
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <CompactListCard items={analysis.cvUpdateSuggestions} title="CV update focus" tone="default" />
            <CompactListCard items={selectedJob.fitReasons} title="Why you fit" tone="accent" />
            <CompactListCard items={selectedJob.riskNotes} title="Key risks / gaps" tone="warning" />
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="surface p-6">
            <div className="section-label">Base CV Sections</div>
            <div className="mt-5 space-y-3">
              {candidateProfile.baseCvSections.map((section) => (
                <div
                  className="flex items-center justify-between rounded-[20px] border border-ink-200/80 bg-ink-50/78 px-4 py-3.5"
                  key={section}
                >
                  <div className="text-sm font-medium text-ink-950">{section}</div>
                  <Waypoints className="h-4 w-4 text-ink-500" />
                </div>
              ))}
            </div>
          </div>

          <div className="surface p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="section-label">Saved Versions</div>
              <Button onClick={() => setStudioTab("working-draft")} size="sm" variant="ghost">
                Open Draft
              </Button>
            </div>
            <div className="mt-5 space-y-3">
              {resumeVersions.slice(0, 4).map((version) => (
                <div
                  className="rounded-[20px] border border-ink-200/80 bg-white px-4 py-4"
                  key={version.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-ink-950">{version.name}</div>
                      <div className="mt-1 text-sm leading-6 text-ink-600">{version.targetRole}</div>
                    </div>
                    <WorkflowStageBadge stage={version.workflowStage} />
                  </div>
                  <div className="mt-3 text-xs uppercase tracking-[0.16em] text-ink-500">
                    Updated {formatDate(version.lastEdited)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-6">
        {selectedEmail ? <EmailOriginCard confidence={selectedConfidence} email={selectedEmail} title="Imported From Gmail" /> : null}

        <section className="surface p-6">
          <div className="section-label">Briefing Rail</div>
          <div className="mt-5 space-y-3">
            <ContextLine label="Active draft" value={relatedVersion.name} />
            <ContextLine label="Editor note" value={relatedVersion.editorNote} />
            <ContextLine label="Keywords" value={relatedVersion.keywords.join(" / ")} />
            <ContextLine label="CV comparison" value={analysis.comparisonSummary} />
            <ContextLine label="Recommendation" value={analysis.recommendationReason} />
            <ContextLine
              label="Beyond CV"
              value="Cover letter, form prep, and outreach now live in separate job workspaces from Job Detail."
            />
          </div>
        </section>
      </aside>
    </div>
  );
}

function AiCollaborationView({
  analysis,
  collaborationMode,
  composer,
  directives,
  featuredSuggestion,
  highImpactSuggestions,
  isApplying,
  messages,
  onAcceptGrounded,
  onAcceptSuggestion,
  onChangeMode,
  onComposerChange,
  onEditSuggestion,
  onPreset,
  onSendPrompt,
  onSetDecision,
  polishSuggestions,
  roleFitSuggestions,
  selectedJob,
  selectedNeedsReview,
}: {
  analysis: ReturnType<typeof useWorkspace>["getJobAnalysis"] extends (job: Job) => infer TResult ? TResult : never;
  collaborationMode: CollaborationMode;
  composer: string;
  directives: string[];
  featuredSuggestion: StudioSuggestion | null;
  highImpactSuggestions: StudioSuggestion[];
  isApplying: boolean;
  messages: ChatMessage[];
  onAcceptGrounded: () => void;
  onAcceptSuggestion: (id: string) => void;
  onChangeMode: (mode: CollaborationMode) => void;
  onComposerChange: (value: string) => void;
  onEditSuggestion: (suggestion: StudioSuggestion) => void;
  onPreset: (value: string) => void;
  onSendPrompt: () => void;
  onSetDecision: (id: string, decision: SuggestionDecision) => void;
  polishSuggestions: StudioSuggestion[];
  roleFitSuggestions: StudioSuggestion[];
  selectedJob: Job;
  selectedNeedsReview: boolean;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,0.78fr)_minmax(0,1.12fr)_minmax(0,0.9fr)]">
      <section className="space-y-6">
        <div className="surface p-6">
          <div className="section-label">Job Brief</div>
          <div className="mt-4 text-sm leading-7 text-ink-700">{selectedJob.summary}</div>
          <div className="mt-5 rounded-[18px] bg-ink-50/82 px-4 py-4 text-sm leading-6 text-ink-700">
            <span className="font-semibold text-ink-950">{analysis.recommendationLabel}</span>
            <span className="mt-1 block">{analysis.comparisonSummary}</span>
          </div>
        </div>

        <CompactListCard items={selectedJob.requiredSkills} title="Required skills" tone="default" />
        <CompactListCard items={selectedJob.preferredSkills} title="Preferred skills" tone="default" />

        <div className="surface p-6">
          <div className="section-label">Fit / Gap Summary</div>
          <div className="mt-5 space-y-4">
            <CompactBullet title="Fit" value={selectedJob.fitReasons[0]} />
            <CompactBullet tone="warning" title="Gap" value={selectedJob.riskNotes[0]} />
            <CompactBullet title="Why surfaced" value={selectedJob.surfacedReason} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="surface p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="section-label">AI Suggestions Queue</div>
              <div className="mt-2 text-sm leading-6 text-ink-600">
                Start with the featured edit, then work down through role-fit and polish. AI can apply grounded updates automatically, but the draft only moves when you approve.
              </div>
            </div>
            <Button disabled={isApplying} onClick={onAcceptGrounded} variant="secondary">
              <CheckCircle2 className="h-4 w-4" />
              {isApplying ? "Applying..." : "Apply AI updates"}
            </Button>
          </div>
        </div>

        {featuredSuggestion ? (
          <SuggestionCard
            featured
            onAccept={() => onAcceptSuggestion(featuredSuggestion.id)}
            onDismiss={() => onSetDecision(featuredSuggestion.id, "dismissed")}
            onEdit={() => onEditSuggestion(featuredSuggestion)}
            suggestion={featuredSuggestion}
          />
        ) : null}

        <SuggestionLane
          isApplying={isApplying}
          label="High impact"
          onAcceptSuggestion={onAcceptSuggestion}
          onEditSuggestion={onEditSuggestion}
          onSetDecision={onSetDecision}
          suggestions={highImpactSuggestions}
        />
        <SuggestionLane
          isApplying={isApplying}
          label="Role fit"
          onAcceptSuggestion={onAcceptSuggestion}
          onEditSuggestion={onEditSuggestion}
          onSetDecision={onSetDecision}
          suggestions={roleFitSuggestions}
        />
        <SuggestionLane
          isApplying={isApplying}
          label="Polish"
          onAcceptSuggestion={onAcceptSuggestion}
          onEditSuggestion={onEditSuggestion}
          onSetDecision={onSetDecision}
          suggestions={polishSuggestions}
        />

        {!featuredSuggestion &&
        highImpactSuggestions.length === 0 &&
        roleFitSuggestions.length === 0 &&
        polishSuggestions.length === 0 ? (
          <div className="surface-subtle p-5 text-sm leading-6 text-ink-600">
            No visible suggestions in the current collaboration mode.
          </div>
        ) : null}
      </section>

      <section className="space-y-6">
        <div className="surface p-6">
          <div className="section-label">Collaboration Mode</div>
          <div className="mt-2 text-sm leading-6 text-ink-600">
            Candidate remains editor of record. Change the evidence posture only when needed.
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <ModeCard
              active={collaborationMode === "grounded_only"}
              description="Only show edits backed directly by evidence from your CV."
              label="Grounded only"
              onClick={() => onChangeMode("grounded_only")}
            />
            <ModeCard
              active={collaborationMode === "allow_adjacency"}
              description="Allow careful adjacent positioning where the evidence is still credible."
              label="Allow adjacency"
              onClick={() => onChangeMode("allow_adjacency")}
            />
          </div>
        </div>

        <div className="surface p-6 md:sticky md:top-24">
          <div className="section-label">Prompt Console</div>
          <div className="mt-4 space-y-3">
            {messages.map((message) => (
              <ChatBubble key={message.id} message={message} />
            ))}
          </div>

          <div className="mt-5 rounded-[22px] border border-ink-200/80 bg-ink-50/82 p-4">
            <div className="flex gap-3">
              <Input
                onChange={(event) => onComposerChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    onSendPrompt();
                  }
                }}
                placeholder="Tell AI what to change..."
                value={composer}
              />
              <Button onClick={onSendPrompt} size="icon" variant="default">
                <Send className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {studioPromptPresets.map((preset) => (
                <button
                  className="rounded-full border border-ink-200/80 bg-white px-3 py-2 text-[12px] font-medium text-ink-700 transition-colors hover:border-ink-300 hover:text-ink-950"
                  key={preset}
                  onClick={() => onPreset(preset)}
                  type="button"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="surface p-6">
          <div className="section-label">Recent Collaboration</div>
          <div className="mt-5 space-y-3">
            {(directives.length > 0
              ? directives
              : [
                  selectedNeedsReview
                    ? "Studio is in cautious mode until the role passes review."
                    : "No manual collaboration directives captured yet.",
                ]
            ).map((item) => (
              <div className="rounded-[18px] bg-ink-50/82 px-4 py-3 text-sm leading-6 text-ink-700" key={item}>
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function WorkingDraftView({
  acceptedCount,
  changedSections,
  collapsedSections,
  compareSection,
  draftSections,
  recentAppliedChanges,
  onMarkReady,
  onOpenCollaboration,
  onRestoreSection,
  onReviseSection,
  onSaveVersion,
  onSetVersionName,
  onToggleCollapse,
  onToggleCompare,
  pendingCount,
  relatedVersion,
  selectedConfidence,
  selectedEmail,
  selectedJob,
  versionName,
}: {
  acceptedCount: number;
  changedSections: number;
  collapsedSections: DraftSectionKey[];
  compareSection: DraftSectionKey | null;
  draftSections: DraftSection[];
  recentAppliedChanges: DraftChangeRecord[];
  onMarkReady: () => void;
  onOpenCollaboration: () => void;
  onRestoreSection: (section: DraftSectionKey) => void;
  onReviseSection: (section: DraftSectionKey) => void;
  onSaveVersion: () => void;
  onSetVersionName: (value: string) => void;
  onToggleCollapse: (section: DraftSectionKey) => void;
  onToggleCompare: (section: DraftSectionKey) => void;
  pendingCount: number;
  relatedVersion: ResumeVersion;
  selectedConfidence: ImportConfidence;
  selectedEmail: ImportedEmail | null;
  selectedJob: Job;
  versionName: string;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.32fr)_360px]">
      <section className="surface p-6 md:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="section-label">Working Draft</div>
            <div className="font-display text-[30px] font-semibold tracking-[-0.05em] text-ink-950">
              {candidateProfile.name}
            </div>
            <div className="text-sm leading-6 text-ink-600">
              {candidateProfile.title} / {candidateProfile.location} / {candidateProfile.email} / {candidateProfile.phone}
            </div>
          </div>

          <div className="rounded-[22px] border border-accent-200/70 bg-accent-100/55 px-4 py-4 text-sm leading-6 text-accent-800">
            Candidate remains editor of record. Every approved change keeps a visible evidence trail.
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <WorkflowStageBadge stage={selectedJob.workflowStage} />
          <div className="rounded-full bg-accent-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800">
            {acceptedCount} approved
          </div>
          <div className="rounded-full bg-ink-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
            {pendingCount} pending
          </div>
          <div className="rounded-full bg-ink-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
            {changedSections} sections changed
          </div>
        </div>

        <div className="mt-5 rounded-[20px] border border-ink-200/80 bg-ink-50/82 px-4 py-4">
          <div className="section-label">Version Name</div>
          <div className="mt-3">
            <Input onChange={(event) => onSetVersionName(event.target.value)} value={versionName} />
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {draftSections.map((section) => (
            <DraftSectionCard
              collapsed={collapsedSections.includes(section.key)}
              compareMode={compareSection === section.key}
              key={section.key}
              onCompare={() => onToggleCompare(section.key)}
              onRestore={() => onRestoreSection(section.key)}
              onRevise={() => onReviseSection(section.key)}
              onToggleCollapse={() => onToggleCollapse(section.key)}
              section={section}
            />
          ))}
        </div>
      </section>

      <aside className="space-y-6">
        <section className="surface p-6">
          <div className="section-label">CV Utility Rail</div>
          <div className="mt-5 grid gap-3">
            <StatTile label="Workflow Stage" value={<WorkflowStageBadge stage={selectedJob.workflowStage} />} />
            <StatTile label="Related Version" value={relatedVersion.name} />
            <StatTile label="Accepted Changes" value={`${acceptedCount}`} />
            <StatTile label="Pending Suggestions" value={`${pendingCount}`} />
          </div>

          <div className="mt-5 rounded-[20px] border border-ink-200/80 bg-ink-50/82 px-4 py-4">
            <div className="section-label">CV Workflow</div>
            <div className="mt-3 space-y-2 text-sm leading-6 text-ink-700">
              <div>1. Compare role to CV</div>
              <div>2. Mark and apply grounded updates</div>
              <div>3. Save a dated version</div>
              <div>4. Mark this CV version ready for the job</div>
              <div>5. Continue materials work from Job Detail</div>
            </div>
          </div>

          <div className="mt-5 grid gap-3">
            <Button onClick={onMarkReady} variant="default">
              <CheckCircle2 className="h-4 w-4" />
              Mark CV Ready
            </Button>
            <Button onClick={onSaveVersion} variant="secondary">
              <Sparkles className="h-4 w-4" />
              Save Version
            </Button>
            <Button onClick={onOpenCollaboration} variant="outline">
              <MessageSquareText className="h-4 w-4" />
              Return to Collaboration
            </Button>
            <Button asChild variant="outline">
              <Link to={`/jobs/${selectedJob.id}`}>
                <ExternalLink className="h-4 w-4" />
                Open Job Detail
              </Link>
            </Button>
          </div>
        </section>

        <section className="surface p-6">
          <div className="section-label">Recent Change Trail</div>
          <div className="mt-5 space-y-3">
            {(recentAppliedChanges.length > 0
              ? recentAppliedChanges.slice(0, 4).map((item) => item.label)
              : ["No approved changes reflected yet."]
            ).map((item) => (
              <div className="rounded-[18px] bg-ink-50/82 px-4 py-3 text-sm leading-6 text-ink-700" key={item}>
                {item}
              </div>
            ))}
          </div>
        </section>

              {selectedEmail ? <EmailOriginCard confidence={selectedConfidence} email={selectedEmail} title="Source Context" /> : null}
      </aside>
    </div>
  );
}

function StudioTabButton({
  active,
  description,
  disabled,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  description: string;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "rounded-[24px] border px-4 py-4 text-left transition-all",
        active
          ? "border-accent-200/80 bg-[linear-gradient(180deg,rgba(245,245,255,0.98),rgba(235,238,255,0.96))] text-ink-950 shadow-[0_18px_34px_rgba(74,84,128,0.12)]"
          : "border-ink-200/80 bg-white/72 text-ink-900 hover:border-ink-300 hover:bg-white",
        disabled ? "cursor-not-allowed opacity-55 hover:border-ink-200/80 hover:bg-white/72" : "",
      )}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        <div
          className={cn(
            "inline-flex h-9 w-9 items-center justify-center rounded-[14px] border",
            active
              ? "border-accent-200/80 bg-white text-accent-700"
              : "border-ink-200/80 bg-ink-50 text-ink-600",
          )}
        >
          {icon}
        </div>
        {label}
      </div>
      <div className="mt-2 text-sm leading-6 text-ink-600">{description}</div>
    </button>
  );
}

function SuggestionCard({
  featured = false,
  isApplying = false,
  onAccept,
  onDismiss,
  onEdit,
  suggestion,
}: {
  featured?: boolean;
  isApplying?: boolean;
  onAccept: () => void;
  onDismiss: () => void;
  onEdit: () => void;
  suggestion: StudioSuggestion;
}) {
  return (
    <div className={cn("surface overflow-hidden p-6", featured ? "border-accent-200/80 bg-[linear-gradient(180deg,rgba(245,248,255,0.96),rgba(255,255,255,0.98))]" : "")}>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {featured ? (
              <div className="rounded-full bg-accent-800 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
                Recommended first edit
              </div>
            ) : null}
            <div className="rounded-full bg-ink-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-700">
              {suggestion.type}
            </div>
            <div
              className={cn(
                "rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]",
                suggestion.confidence === "grounded"
                  ? "bg-accent-100 text-accent-800"
                  : "bg-violet-100 text-violet-600",
              )}
            >
              {suggestion.confidence === "grounded" ? "Grounded" : "Adjacent"}
            </div>
          </div>
          <div>
            <div className="font-display text-[24px] font-semibold tracking-[-0.04em] text-ink-950">
              {suggestion.title}
            </div>
            <div className="mt-2 text-sm leading-6 text-ink-600">{suggestion.rationale}</div>
          </div>
          <div className="rounded-[20px] border border-ink-200/80 bg-ink-50/82 px-4 py-4">
            <div className="section-label">Suggested wording</div>
            <div className="mt-3 text-sm leading-7 text-ink-700">{suggestion.suggestedText}</div>
          </div>
          <div className="rounded-[20px] border border-accent-200/70 bg-accent-100/40 px-4 py-4">
            <div className="section-label">Evidence</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestion.evidenceLinks.map((link) => (
                <div
                  className="rounded-full border border-accent-200/80 bg-white px-3 py-2 text-[12px] font-medium text-accent-800"
                  key={`${suggestion.id}-${link.evidenceId}`}
                >
                  {getEvidenceMeta(link)}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-2 xl:w-[156px]">
          <Button disabled={isApplying} onClick={onAccept} variant="default">
            <CheckCircle2 className="h-4 w-4" />
            {isApplying ? "Applying..." : "Accept"}
          </Button>
          <Button onClick={onEdit} variant="outline">
            <PencilLine className="h-4 w-4" />
            Edit
          </Button>
          <Button onClick={onDismiss} variant="ghost">
            <X className="h-4 w-4" />
            Dismiss
          </Button>
        </div>
      </div>
    </div>
  );
}

function SuggestionLane({
  isApplying,
  label,
  onAcceptSuggestion,
  onEditSuggestion,
  onSetDecision,
  suggestions,
}: {
  isApplying: boolean;
  label: string;
  onAcceptSuggestion: (id: string) => void;
  onEditSuggestion: (suggestion: StudioSuggestion) => void;
  onSetDecision: (id: string, decision: SuggestionDecision) => void;
  suggestions: StudioSuggestion[];
}) {
  if (suggestions.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="section-label">{label}</div>
      <div className="space-y-4">
        {suggestions.map((suggestion) => (
          <SuggestionCard
            isApplying={isApplying}
            key={suggestion.id}
            onAccept={() => onAcceptSuggestion(suggestion.id)}
            onDismiss={() => onSetDecision(suggestion.id, "dismissed")}
            onEdit={() => onEditSuggestion(suggestion)}
            suggestion={suggestion}
          />
        ))}
      </div>
    </div>
  );
}

function DraftSectionCard({
  collapsed,
  compareMode,
  onCompare,
  onRestore,
  onRevise,
  onToggleCollapse,
  section,
}: {
  collapsed: boolean;
  compareMode: boolean;
  onCompare: () => void;
  onRestore: () => void;
  onRevise: () => void;
  onToggleCollapse: () => void;
  section: DraftSection;
}) {
  const values = compareMode ? section.base : section.current;

  return (
    <div className="rounded-[24px] border border-ink-200/80 bg-ink-50/55 px-5 py-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="section-label">{section.title}</div>
          {section.changed ? (
            <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-accent-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Edited
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={onRevise} size="sm" variant="ghost">
            <RefreshCw className="h-4 w-4" />
            Revise with AI
          </Button>
          <Button onClick={onCompare} size="sm" variant="ghost">
            <SplitSquareVertical className="h-4 w-4" />
            {compareMode ? "Hide Base" : "Compare Base"}
          </Button>
          <Button onClick={onRestore} size="sm" variant="ghost">
            <RotateCcw className="h-4 w-4" />
            Restore Previous
          </Button>
          <Button onClick={onToggleCollapse} size="sm" variant="ghost">
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            {collapsed ? "Expand" : "Collapse"}
          </Button>
        </div>
      </div>

      {collapsed ? null : (
        <>
          <div className="mt-5 space-y-3">
            {values.map((value) => (
              <div
                className={cn(
                  "text-sm leading-7 text-ink-700",
                  section.key === "skills"
                    ? "mr-2 inline-flex rounded-full bg-white px-3 py-1.5 text-xs font-medium leading-none text-ink-700"
                    : "rounded-[18px] bg-white/84 px-4 py-3",
                )}
                key={value}
              >
                {value}
              </div>
            ))}
          </div>

          {section.changes.length > 0 ? (
            <div className="mt-5 border-t border-ink-200/80 pt-5">
              <div className="section-label">Accepted changes</div>
              <div className="mt-4 space-y-3">
                {section.changes.map((change) => (
                  <div className="rounded-[18px] bg-white px-4 py-4" key={change.id}>
                    <div className="text-sm font-semibold text-ink-950">{change.label}</div>
                    <div className="mt-2 text-sm leading-6 text-ink-600">{change.after}</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {change.evidenceLinks.map((link) => (
                        <div
                          className="rounded-full border border-accent-200/70 bg-accent-100/45 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800"
                          key={`${change.id}-${link.evidenceId}`}
                        >
                          {getEvidenceMeta(link)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function EvidenceCard({ evidence }: { evidence: CvEvidenceItem }) {
  return (
    <div className="rounded-[20px] border border-ink-200/80 bg-white px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-ink-950">{evidence.title}</div>
          <div className="mt-1 text-xs uppercase tracking-[0.16em] text-ink-500">
            {evidence.company ?? evidence.source}
            {evidence.timeframe ? ` / ${evidence.timeframe}` : ""}
          </div>
        </div>
        <FolderGit2 className="h-4 w-4 text-accent-800" />
      </div>
      <div className="mt-3 text-sm leading-6 text-ink-700">{evidence.bullet}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {evidence.tags.slice(0, 4).map((tag) => (
          <div
            className="rounded-full bg-ink-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600"
            key={tag}
          >
            {tag}
          </div>
        ))}
      </div>
    </div>
  );
}

function ModeCard({
  active,
  description,
  label,
  onClick,
}: {
  active: boolean;
  description: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "rounded-[22px] border px-4 py-4 text-left transition-all",
        active
          ? "border-accent-200/80 bg-accent-100/45 text-ink-950 shadow-[0_12px_26px_rgba(61,72,103,0.08)]"
          : "border-ink-200/80 bg-ink-50/55 text-ink-700 hover:border-ink-300 hover:bg-white",
      )}
      onClick={onClick}
      type="button"
    >
      <div className="text-sm font-semibold text-ink-950">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-600">{description}</div>
    </button>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  return (
    <div
      className={cn(
        "rounded-[20px] px-4 py-4 text-sm leading-6",
        message.role === "assistant"
          ? "border border-accent-200/70 bg-accent-100/32 text-ink-800"
          : "border border-ink-200/80 bg-white text-ink-700",
      )}
    >
      <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">
        {message.role === "assistant" ? <Bot className="h-3.5 w-3.5" /> : <MessageSquareText className="h-3.5 w-3.5" />}
        {message.role === "assistant" ? "AI assistant" : "Candidate"}
      </div>
      {message.content}
    </div>
  );
}

function CompactListCard({
  items,
  title,
  tone,
}: {
  items: string[];
  title: string;
  tone: "accent" | "default" | "warning";
}) {
  const toneClass =
    tone === "accent"
      ? "border-accent-200/70 bg-accent-100/30"
      : tone === "warning"
        ? "border-rose-100 bg-rose-100/45"
        : "border-ink-200/80 bg-white";

  return (
    <div className={`surface border p-6 ${toneClass}`}>
      <div className="section-label">{title}</div>
      <div className="mt-5 space-y-3">
        {items.map((item) => (
          <div className="rounded-[18px] bg-white/85 px-4 py-3 text-sm leading-6 text-ink-700" key={item}>
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function CompactBullet({
  title,
  value,
  tone = "default",
}: {
  title: string;
  value: string;
  tone?: "default" | "warning";
}) {
  return (
    <div
      className={cn(
        "rounded-[18px] px-4 py-4",
        tone === "warning" ? "bg-rose-100/45 text-rose-600" : "bg-ink-50/82 text-ink-700",
      )}
    >
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">{title}</div>
      <div className="mt-2 text-sm leading-6">{value}</div>
    </div>
  );
}

function ContextCard({
  label,
  tone,
  value,
}: {
  label: string;
  tone: "accent" | "default";
  value: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[22px] border px-4 py-4",
        tone === "accent"
          ? "border-accent-200/80 bg-accent-100/36"
          : "border-ink-200/80 bg-ink-50/76",
      )}
    >
      <div className="section-label">{label}</div>
      <div className="mt-3 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function ContextLine({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-[18px] border border-ink-200/80 bg-ink-50/82 px-4 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-[20px] border border-ink-200/80 bg-white px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-3 text-sm font-medium leading-6 text-ink-950">{value}</div>
    </div>
  );
}
