import { generateMaterialDraftContent } from "./ai/materials-authoring-service.mjs";

function timestamp() {
  return new Date().toISOString();
}

function hasAuthoringIntelligence(draft) {
  return (
    draft &&
    Array.isArray(draft.evidenceIds) &&
    Array.isArray(draft.generationNotes) &&
    typeof draft.recommendedUse === "string" &&
    typeof draft.generationMode === "string"
  );
}

function materialDraftsForJob(store, jobId) {
  return (store.workspace.materialDrafts ?? []).filter((draft) => draft.jobId === jobId);
}

function replaceDraft(store, nextDraft) {
  store.workspace.materialDrafts = (store.workspace.materialDrafts ?? []).map((draft) =>
    draft.id === nextDraft.id ? nextDraft : draft,
  );
}

export async function ensureJobMaterialDrafts(store, job, relatedVersion) {
  const next = [...(store.workspace.materialDrafts ?? [])];
  store.workspace.materialDrafts = next;

  for (const workspace of ["cover_letter", "form_prep", "outreach"]) {
    const existing = next.find((draft) => draft.jobId === job.id && draft.workspace === workspace) ?? null;
    if (!existing) {
      next.push(
        await generateMaterialDraftContent({
          existingDraft: null,
          job,
          mode: "grounded_only",
          relatedVersion,
          workspace,
        }),
      );
      continue;
    }

    if (!hasAuthoringIntelligence(existing)) {
      const regenerated = await generateMaterialDraftContent({
        existingDraft: existing,
        job,
        mode: existing.generationMode ?? "grounded_only",
        relatedVersion,
        workspace,
      });
      replaceDraft(store, {
        ...regenerated,
        status: existing.status ?? regenerated.status,
        updatedAt: existing.updatedAt ?? regenerated.updatedAt,
      });
    }
  }

  return materialDraftsForJob(store, job.id);
}

export async function getJobMaterialDraft(store, job, workspace, relatedVersion) {
  const drafts = await ensureJobMaterialDrafts(store, job, relatedVersion);
  return drafts.find((draft) => draft.workspace === workspace) ?? null;
}

export async function regenerateMaterialDraft(store, job, workspace, relatedVersion, mode = "grounded_only") {
  const current = await getJobMaterialDraft(store, job, workspace, relatedVersion);
  const nextDraft = await generateMaterialDraftContent({
    existingDraft: current,
    job,
    mode,
    relatedVersion,
    workspace,
  });

  const normalized = {
    ...nextDraft,
    status: current?.status === "ready" ? "draft" : current?.status ?? "draft",
    updatedAt: timestamp(),
  };

  if (current) {
    replaceDraft(store, normalized);
  } else {
    store.workspace.materialDrafts = [...(store.workspace.materialDrafts ?? []), normalized];
  }

  return normalized;
}

export async function saveMaterialDraft(store, job, workspace, relatedVersion, payload) {
  const current = await getJobMaterialDraft(store, job, workspace, relatedVersion);
  const nextDraft = {
    ...(current ?? {}),
    checklist: payload.checklist ?? current?.checklist ?? [],
    entries: payload.entries,
    evidenceIds: payload.evidenceIds ?? current?.evidenceIds ?? [],
    generationMode: payload.generationMode ?? current?.generationMode ?? "grounded_only",
    generationNotes: payload.generationNotes ?? current?.generationNotes ?? [],
    id: current?.id ?? `material-${job.id}-${workspace}`,
    jobId: job.id,
    lastGeneratedAt: payload.lastGeneratedAt ?? current?.lastGeneratedAt ?? null,
    recommendedUse: payload.recommendedUse ?? current?.recommendedUse ?? "",
    status: payload.status,
    summary: payload.summary,
    title: payload.title,
    updatedAt: timestamp(),
    workspace,
  };

  if (current) {
    replaceDraft(store, nextDraft);
  } else {
    store.workspace.materialDrafts = [...(store.workspace.materialDrafts ?? []), nextDraft];
  }

  return nextDraft;
}
