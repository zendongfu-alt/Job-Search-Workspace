import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  FileStack,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionHeading } from "@/components/shared/section-heading";
import { ImportConfidenceBadge, WorkflowStageBadge } from "@/components/shared/badges";
import { candidateProfile } from "@/data/mockData";
import { useEmailImport } from "@/features/email-import/hooks/use-email-import";
import {
  getImportConfidence,
  getImportConfidenceActionGuidance,
  getImportConfidenceWorkspacePosture,
  getJobConfidenceNarrative,
} from "@/features/email-import/workflow";
import {
  fromMaterialWorkspaceSlug,
  materialWorkspaceMeta,
  toMaterialWorkspaceSlug,
} from "@/features/job-materials/meta";
import { useWorkspace } from "@/features/workspace/use-workspace";
import type { JobMaterialDraft, MaterialWorkspace } from "@/types";

type AuthoringMode = "grounded_only" | "allow_adjacency";

export function JobMaterialsPage() {
  const navigate = useNavigate();
  const { jobId, workspaceKey } = useParams();
  const workspace = fromMaterialWorkspaceSlug(workspaceKey ?? "") ?? "cover_letter";
  const {
    ensureMaterialsForJob,
    generateMaterialDraft,
    getJobAnalysis,
    getMaterialDraft,
    jobs,
    saveMaterialDraft,
  } = useWorkspace();
  const { getImportedEmailForJob } = useEmailImport();

  const job = useMemo(() => jobs.find((item) => item.id === jobId) ?? null, [jobId, jobs]);
  const draft = job ? getMaterialDraft(job.id, workspace) : null;
  const analysis = job ? getJobAnalysis(job) : null;
  const importedEmail = job ? getImportedEmailForJob(job) : null;
  const importConfidence = job ? getImportConfidence(job, importedEmail) : "workflow_ready";
  const evidenceById = useMemo(
    () => Object.fromEntries(candidateProfile.evidenceLibrary.map((item) => [item.id, item])),
    [],
  );

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [entries, setEntries] = useState<JobMaterialDraft["entries"]>([]);
  const [checklist, setChecklist] = useState<string[]>([]);
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [generationMode, setGenerationMode] = useState<AuthoringMode>("grounded_only");
  const [generationNotes, setGenerationNotes] = useState<string[]>([]);
  const [recommendedUse, setRecommendedUse] = useState("");
  const [lastGeneratedAt, setLastGeneratedAt] = useState<string | null>(null);
  const [savingState, setSavingState] = useState<"idle" | "saving">("idle");
  const [generationState, setGenerationState] = useState<"idle" | "generating">("idle");

  useEffect(() => {
    if (job?.id) {
      void ensureMaterialsForJob(job.id);
    }
  }, [ensureMaterialsForJob, job?.id]);

  useEffect(() => {
    if (!draft) return;
    hydrateFromDraft(draft, {
      setChecklist,
      setEntries,
      setEvidenceIds,
      setGenerationMode,
      setGenerationNotes,
      setLastGeneratedAt,
      setRecommendedUse,
      setSummary,
      setTitle,
    });
  }, [draft]);

  if (!job) {
    return <div className="surface p-6 text-sm text-ink-700">No job is available for this materials workspace.</div>;
  }

  const workspaceMeta = materialWorkspaceMeta[workspace];
  const resolvedEvidence = evidenceIds
    .map((id) => evidenceById[id])
    .filter((item): item is (typeof candidateProfile.evidenceLibrary)[number] => Boolean(item));

  const persistDraft = async (status: "draft" | "ready") => {
    setSavingState("saving");
    try {
      await saveMaterialDraft(job.id, workspace, {
        checklist,
        entries,
        evidenceIds,
        generationMode,
        generationNotes,
        lastGeneratedAt,
        recommendedUse,
        status,
        summary,
        title,
      });
    } finally {
      setSavingState("idle");
    }
  };

  const handleGenerate = async (mode: AuthoringMode = generationMode) => {
    setGenerationState("generating");
    try {
      const nextDraft = await generateMaterialDraft(job.id, workspace, mode);
      hydrateFromDraft(nextDraft, {
        setChecklist,
        setEntries,
        setEvidenceIds,
        setGenerationMode,
        setGenerationNotes,
        setLastGeneratedAt,
        setRecommendedUse,
        setSummary,
        setTitle,
      });
    } finally {
      setGenerationState("idle");
    }
  };

  return (
    <div className="space-y-6">
      <section className="surface-hero p-6 md:p-7">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="space-y-3">
            <div className="section-label">Job Materials</div>
            <div className="page-title">{workspaceMeta.label}</div>
            <div className="max-w-3xl text-sm leading-7 text-ink-700">{workspaceMeta.description}</div>
            <div className="flex flex-wrap items-center gap-2">
              <WorkflowStageBadge stage={job.workflowStage} />
              <div className="rounded-full bg-ink-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-700">
                {job.title}
              </div>
              <div className="rounded-full bg-accent-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-800">
                {draft?.status.replaceAll("_", " ") ?? "draft"}
              </div>
              <div className="rounded-full bg-white/82 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                {generationMode === "grounded_only" ? "Grounded only" : "Allow adjacency"}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 xl:w-[560px]">
            <Button asChild variant="outline">
              <Link to={`/jobs/${job.id}`}>
                <ArrowLeft className="h-4 w-4" />
                Back to Job Detail
              </Link>
            </Button>
            <Button
              disabled={generationState === "generating"}
              onClick={() => void handleGenerate(generationMode)}
              variant="secondary"
            >
              <Sparkles className="h-4 w-4" />
              {generationState === "generating" ? "Generating..." : draft ? "Refresh Draft" : "Generate Draft"}
            </Button>
            <Button
              disabled={savingState === "saving"}
              onClick={() => void persistDraft("draft")}
              variant="secondary"
            >
              <Save className="h-4 w-4" />
              {savingState === "saving" ? "Saving..." : "Save Draft"}
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          {(["cover_letter", "form_prep", "outreach"] as MaterialWorkspace[]).map((item) => (
            <button
              className={`rounded-[22px] border px-4 py-4 text-left transition-all ${
                item === workspace
                  ? "border-accent-200/80 bg-accent-100/42 text-ink-950 shadow-[0_12px_24px_rgba(61,72,103,0.08)]"
                  : "border-ink-200/80 bg-white/72 text-ink-700 hover:border-ink-300 hover:bg-white"
              }`}
              key={item}
              onClick={() => navigate(`/jobs/${job.id}/materials/${toMaterialWorkspaceSlug(item)}`)}
              type="button"
            >
              <div className="text-sm font-semibold text-ink-950">{materialWorkspaceMeta[item].shortLabel}</div>
              <div className="mt-2 text-sm leading-6 text-ink-600">{materialWorkspaceMeta[item].description}</div>
            </button>
          ))}
        </div>

        <div className="mt-5 rounded-[22px] border border-white/90 bg-white/86 px-4 py-4 text-sm leading-6 text-ink-700">
          <div className="section-label">Workspace posture</div>
          <div className="mt-2">{getImportConfidenceWorkspacePosture(importConfidence)}</div>
          {job.source === "Gmail Import" ? (
            <div className="mt-3 rounded-[18px] border border-amber-200/80 bg-amber-100/70 px-4 py-3 text-amber-700">
              {getImportConfidenceActionGuidance(importConfidence)}
            </div>
          ) : null}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_380px]">
        <section className="space-y-6">
          <section className="surface-working p-6 md:p-7">
            <SectionHeading
              eyebrow="Authoring"
              title={`${workspaceMeta.label} workspace`}
              description="This workspace now carries grounded authoring intelligence attached to the job. Generate, edit, save, and mark the material ready without pulling the work back into AI CV Studio."
            />

            <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div className="rounded-[22px] border border-ink-200/80 bg-ink-50/76 px-4 py-4">
                <div className="section-label">Document Title</div>
                <div className="mt-3">
                  <Input onChange={(event) => setTitle(event.target.value)} value={title} />
                </div>
              </div>

              <div className="rounded-[22px] border border-ink-200/80 bg-ink-50/76 px-4 py-4">
                <div className="section-label">Authoring Mode</div>
                <div className="mt-3 grid gap-2">
                  <Button
                    onClick={() => setGenerationMode("grounded_only")}
                    type="button"
                    variant={generationMode === "grounded_only" ? "default" : "outline"}
                  >
                    Grounded Only
                  </Button>
                  <Button
                    onClick={() => setGenerationMode("allow_adjacency")}
                    type="button"
                    variant={generationMode === "allow_adjacency" ? "default" : "outline"}
                  >
                    Allow Adjacency
                  </Button>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-[22px] border border-ink-200/80 bg-ink-50/76 px-4 py-4">
              <div className="section-label">Purpose</div>
              <textarea
                className="mt-3 min-h-[96px] w-full rounded-[18px] border border-ink-200/80 bg-white px-4 py-4 text-sm leading-7 text-ink-800 outline-none"
                onChange={(event) => setSummary(event.target.value)}
                value={summary}
              />
            </div>

            <div className="mt-5 rounded-[22px] border border-accent-200/80 bg-accent-100/32 px-4 py-4">
              <div className="section-label">Recommended use</div>
              <div className="mt-3 text-sm leading-7 text-ink-800">{recommendedUse}</div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-500">
                <span>Last generated: {formatTimestamp(lastGeneratedAt)}</span>
                <span>Worth applying: {analysis?.recommendationLabel ?? "Review pending"}</span>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {entries.map((entry, index) => {
                const entryEvidence = (entry.sourceEvidenceIds ?? [])
                  .map((id) => evidenceById[id])
                  .filter((item): item is (typeof candidateProfile.evidenceLibrary)[number] => Boolean(item));

                return (
                  <div className="rounded-[22px] border border-ink-200/80 bg-white px-5 py-5" key={entry.id}>
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <div className="section-label">{entry.label}</div>
                        {entry.helperText ? (
                          <div className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">{entry.helperText}</div>
                        ) : null}
                      </div>
                      {entryEvidence.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {entryEvidence.map((item) => (
                            <div
                              className="rounded-full border border-accent-200/80 bg-accent-100/50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-800"
                              key={item.id}
                            >
                              {item.title}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <textarea
                      className="mt-4 min-h-[120px] w-full rounded-[18px] border border-ink-200/80 bg-ink-50/76 px-4 py-4 text-sm leading-7 text-ink-800 outline-none"
                      onChange={(event) =>
                        setEntries((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, body: event.target.value } : item,
                          ),
                        )
                      }
                      value={entry.body}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </section>

        <aside className="space-y-6">
          <section className="surface-support p-6">
            <SectionHeading
              eyebrow="Job Context"
              title="Why this material exists"
              description="Keep the material tightly attached to the specific role rather than letting it turn into a generic asset."
            />
            <div className="mt-5 space-y-3">
              <ContextLine label="Role" value={job.title} />
              <ContextLine label="Company" value={job.company} />
              <ContextLine label="Worth Applying" value={analysis?.recommendationLabel ?? "Review pending"} />
              <ContextLine label="Strongest fit" value={job.strongestFitSignal} />
              {job.source === "Gmail Import" ? (
                <div className="rounded-md bg-white px-3 py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
                    Workflow confidence
                  </div>
                  <div className="mt-2">
                    <ImportConfidenceBadge confidence={importConfidence} />
                  </div>
                  <div className="mt-2 text-sm leading-6 text-ink-700">
                    {getJobConfidenceNarrative(job, importedEmail)}
                  </div>
                  <div className="mt-3 rounded-[18px] border border-amber-200/80 bg-amber-100/70 px-4 py-3 text-sm leading-6 text-amber-700">
                    {getImportConfidenceActionGuidance(importConfidence)}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <details className="surface-support group p-6" open>
            <summary className="list-none cursor-pointer">
              <SectionHeading
                eyebrow="Grounding"
                title="Evidence used"
                description="Authoring intelligence should stay tied to the actual candidate evidence rather than generic job-search copy."
              />
            </summary>
            <div className="mt-5 space-y-3">
              {resolvedEvidence.map((item) => (
                <div className="rounded-[18px] border border-ink-200/80 bg-ink-50/82 px-4 py-3" key={item.id}>
                  <div className="text-sm font-semibold text-ink-900">{item.title}</div>
                  <div className="mt-2 text-sm leading-6 text-ink-700">{item.bullet}</div>
                </div>
              ))}
            </div>
          </details>

          <details className="surface-support group p-6">
            <summary className="list-none cursor-pointer">
              <SectionHeading
                eyebrow="Generation Notes"
                title="How to use this draft"
                description="These notes keep the workspace inside the Milestone 3 boundary: authoring intelligence, not auto-apply or auto-fill."
              />
            </summary>
            <div className="mt-5 space-y-3">
              {generationNotes.map((item) => (
                <div className="rounded-[18px] bg-ink-50/82 px-4 py-3 text-sm leading-6 text-ink-700" key={item}>
                  {item}
                </div>
              ))}
            </div>
          </details>

          <section className="surface-support p-6">
            <SectionHeading
              eyebrow="Checklist"
              title="Finish this workspace"
              description="Generate the role-specific content, edit it manually where needed, then mark the material ready inside the same job execution chain."
            />
            <div className="mt-5 space-y-3">
              {checklist.map((item) => (
                <div className="rounded-[18px] bg-ink-50/82 px-4 py-3 text-sm leading-6 text-ink-700" key={item}>
                  {item}
                </div>
              ))}
            </div>
            <div className="mt-5 hidden gap-3 md:grid">
              <Button
                disabled={generationState === "generating"}
                onClick={() => void handleGenerate(generationMode)}
                variant="outline"
              >
                <RefreshCw className="h-4 w-4" />
                {generationState === "generating" ? "Refreshing..." : "Regenerate"}
              </Button>
              <Button disabled={savingState === "saving"} onClick={() => void persistDraft("ready")} variant="default">
                <CheckCircle2 className="h-4 w-4" />
                Mark Ready
              </Button>
              <Button asChild variant="outline">
                <Link to={`/cv-studio?job=${job.id}&tab=working-draft`}>
                  <FileStack className="h-4 w-4" />
                  Return to CV Studio
                </Link>
              </Button>
            </div>
          </section>
        </aside>
      </div>

      <div className="mobile-floating-action md:hidden">
        <div className="grid gap-3">
          <Button
            disabled={savingState === "saving"}
            onClick={() => void persistDraft("ready")}
            variant="default"
          >
            <CheckCircle2 className="h-4 w-4" />
            Mark Ready
          </Button>
          <Button
            disabled={generationState === "generating"}
            onClick={() => void persistDraft("draft")}
            variant="outline"
          >
            <Save className="h-4 w-4" />
            {savingState === "saving" ? "Saving..." : "Save Draft"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function hydrateFromDraft(
  draft: JobMaterialDraft,
  setters: {
    setChecklist: (value: string[]) => void;
    setEntries: (value: JobMaterialDraft["entries"]) => void;
    setEvidenceIds: (value: string[]) => void;
    setGenerationMode: (value: AuthoringMode) => void;
    setGenerationNotes: (value: string[]) => void;
    setLastGeneratedAt: (value: string | null) => void;
    setRecommendedUse: (value: string) => void;
    setSummary: (value: string) => void;
    setTitle: (value: string) => void;
  },
) {
  setters.setTitle(draft.title);
  setters.setSummary(draft.summary);
  setters.setEntries(draft.entries);
  setters.setChecklist(draft.checklist);
  setters.setEvidenceIds(draft.evidenceIds ?? []);
  setters.setGenerationMode((draft.generationMode ?? "grounded_only") as AuthoringMode);
  setters.setGenerationNotes(draft.generationNotes ?? []);
  setters.setRecommendedUse(draft.recommendedUse ?? "");
  setters.setLastGeneratedAt(draft.lastGeneratedAt ?? null);
}

function formatTimestamp(value: string | null) {
  if (!value) return "Not generated yet";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  }).format(new Date(value));
}

function ContextLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] border border-ink-200/80 bg-ink-50/82 px-4 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}
