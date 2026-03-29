import { candidateProfile } from "../bootstrap-data.mjs";
import { buildDeterministicJobAnalysis, getStudioEvidence } from "./deterministic-engine.mjs";
import { createStructuredResponse, isOpenAiConfigured } from "./openai-client.mjs";

const MATERIAL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "recommendedUse", "generationNotes", "entries"],
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    recommendedUse: { type: "string" },
    generationNotes: {
      type: "array",
      items: { type: "string" },
    },
    entries: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "body", "helperText"],
        properties: {
          label: { type: "string" },
          body: { type: "string" },
          helperText: { type: "string" },
        },
      },
    },
  },
};

function timestamp() {
  return new Date().toISOString();
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function normalizeSentence(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function chooseEvidence(job, relatedVersion, workspace) {
  const evidence = getStudioEvidence(job, relatedVersion);
  const fallback = candidateProfile.evidenceLibrary;
  const pool = evidence.length > 0 ? evidence : fallback;

  const preferredTags =
    workspace === "cover_letter"
      ? ["leadership", "integration", "platform modernization"]
      : workspace === "form_prep"
        ? ["api governance", "integration", "regulated delivery"]
        : ["client-facing", "architecture leadership", "integration"];

  const scored = pool
    .map((item) => ({
      item,
      score: preferredTags.reduce(
        (total, tag) => total + (item.tags.includes(tag) ? 2 : 0),
        0,
      ),
    }))
    .sort((left, right) => right.score - left.score);

  return unique(scored.map(({ item }) => item).slice(0, 3));
}

function buildChecklist(workspace) {
  if (workspace === "cover_letter") {
    return [
      "Use only for higher-value roles where added narrative should improve conversion.",
      "Keep all claims grounded in the linked CV version and evidence library.",
      "Keep the document short enough to feel intentional rather than generic.",
    ];
  }

  if (workspace === "form_prep") {
    return [
      "Prepare concise field-ready answers only.",
      "Do not try to auto-fill or auto-submit any external application form.",
      "Keep answers short enough to paste into common recruiter and ATS inputs.",
    ];
  }

  return [
    "Keep the message concise and role-specific.",
    "Avoid sounding like bulk outreach or generic networking.",
    "Reference the tailored CV only after the core fit is already clear.",
  ];
}

function buildDeterministicMaterialDraft({ analysis, existingDraft, job, mode, relatedVersion, workspace }) {
  const evidence = chooseEvidence(job, relatedVersion, workspace);
  const [primary, secondary, tertiary] = evidence;
  const evidenceIds = evidence.map((item) => item.id);
  const safestMode = mode === "allow_adjacency" ? "allow_adjacency" : "grounded_only";
  const fitLine = normalizeSentence(job.strongestFitSignal || analysis.recommendationReason);
  const matchLine =
    analysis.matchedSkills.length > 0
      ? analysis.matchedSkills.slice(0, 3).join(", ")
      : job.keySkills.slice(0, 3).join(", ");
  const versionLabel = relatedVersion?.name ?? "the linked tailored CV";
  const status = existingDraft?.status ?? "not_started";

  if (workspace === "cover_letter") {
    return {
      id: existingDraft?.id ?? `material-${job.id}-cover-letter`,
      jobId: job.id,
      workspace,
      title: existingDraft?.title ?? `${job.company} cover letter draft`,
      summary:
        normalizeSentence(
          `${analysis.recommendationLabel}. Use a short narrative to connect ${job.title} at ${job.company} to your strongest role-fit evidence before the manual apply step.`,
        ) || "Cover letter draft.",
      status,
      updatedAt: existingDraft?.updatedAt ?? timestamp(),
      entries: [
        {
          id: `${job.id}-cover-opening`,
          label: "Opening",
          body: `I am applying for the ${job.title} role at ${job.company} because the remit aligns closely with my background leading ${matchLine} work in regulated financial-services environments.`,
          helperText: `Lead with the role, company, and strongest overlap. Ground this in ${primary?.title ?? "the strongest linked evidence"}.`,
          sourceEvidenceIds: primary ? [primary.id] : evidenceIds,
        },
        {
          id: `${job.id}-cover-fit`,
          label: "Relevant evidence",
          body: `The strongest fit comes from ${primary?.title ?? "my recent architecture work"}, where I ${normalizeSentence(primary?.bullet ?? candidateProfile.summary)}. I would reinforce that with ${secondary?.title ?? "a second linked example"} to show this is not a one-off match.`,
          helperText: "Use two grounded proof points. Do not repeat the CV summary verbatim.",
          sourceEvidenceIds: [primary?.id, secondary?.id].filter(Boolean),
        },
        {
          id: `${job.id}-cover-close`,
          label: "Close",
          body: `I have prepared a tailored CV version (${versionLabel}) for this role and would value the opportunity to discuss how that experience could support ${job.company}'s priorities.`,
          helperText: "Close practically. Reference the tailored CV and next step without generic enthusiasm language.",
          sourceEvidenceIds: tertiary ? [tertiary.id] : evidenceIds,
        },
      ],
      checklist: buildChecklist(workspace),
      evidenceIds,
      generationMode: safestMode,
      generationNotes: [
        "Keep the letter short and specific to the job rather than broadly motivational.",
        "Use only evidence already present in the CV and evidence library.",
        "This should strengthen the package, not become a second version of the CV.",
      ],
      lastGeneratedAt: existingDraft?.lastGeneratedAt ?? timestamp(),
      recommendedUse:
        analysis.worthApplying === "strong_yes"
          ? "Recommended when this role is a top-tier opportunity and a concise narrative should improve conversion."
          : "Use selectively for higher-value roles after the CV is already in good shape.",
    };
  }

  if (workspace === "form_prep") {
    return {
      id: existingDraft?.id ?? `material-${job.id}-form-prep`,
      jobId: job.id,
      workspace,
      title: existingDraft?.title ?? `${job.company} application form prep`,
      summary: normalizeSentence(
        `Prepare field-ready answers for ${job.company}'s application flow using the same evidence base as the tailored CV. No auto-fill or auto-submit.`,
      ),
      status,
      updatedAt: existingDraft?.updatedAt ?? timestamp(),
      entries: [
        {
          id: `${job.id}-form-interest`,
          label: "Why are you interested in this role?",
          body: `I am interested in the ${job.title} role because it sits at the intersection of ${matchLine} and practical delivery leadership, which matches the core of my recent solution-architecture work.`,
          helperText: "Target 2-3 sentences. Keep this paste-ready for ATS fields.",
          sourceEvidenceIds: primary ? [primary.id] : evidenceIds,
        },
        {
          id: `${job.id}-form-fit`,
          label: "What makes you a strong fit?",
          body: `My strongest fit is ${fitLine.toLowerCase()}. I would support that with evidence from ${primary?.title ?? "my recent CV evidence"} and ${secondary?.title ?? "a second relevant example"} rather than broad claims.`,
          helperText: "One short fit answer with two evidence anchors is better than a long generic response.",
          sourceEvidenceIds: [primary?.id, secondary?.id].filter(Boolean),
        },
        {
          id: `${job.id}-form-value`,
          label: "What value would you bring in the first 90 days?",
          body: `I would bring structured solution design, cross-functional architecture direction, and pragmatic delivery alignment to the role, with an emphasis on ${analysis.matchedSkills.slice(0, 2).join(" and ") || job.keySkills.slice(0, 2).join(" and ")}.`,
          helperText: "Keep this practical and delivery-focused rather than visionary.",
          sourceEvidenceIds: tertiary ? [tertiary.id] : evidenceIds,
        },
        {
          id: `${job.id}-form-logistics`,
          label: "Logistics and context",
          body: `Prepare concise answers for notice period, location, work model (${job.workModel}), and compensation range expectations before opening the external form.`,
          helperText: "This is preparation only. Do not automate the actual form completion.",
          sourceEvidenceIds: [],
        },
      ],
      checklist: buildChecklist(workspace),
      evidenceIds,
      generationMode: safestMode,
      generationNotes: [
        "Keep every answer concise enough to paste into standard ATS fields.",
        "Prefer concrete overlap and delivery examples over generic motivation statements.",
        "Use this to reduce repetitive form-writing time, not to create long prose.",
      ],
      lastGeneratedAt: existingDraft?.lastGeneratedAt ?? timestamp(),
      recommendedUse: "Recommended once the CV is ready and the external application form is the next step.",
    };
  }

  return {
    id: existingDraft?.id ?? `material-${job.id}-outreach`,
    jobId: job.id,
    workspace,
    title: existingDraft?.title ?? `${job.company} outreach draft`,
    summary: normalizeSentence(
      `Prepare a concise role-specific outreach note for ${job.company}. This is optional and should stay grounded in the job and the tailored CV.`,
    ),
    status,
    updatedAt: existingDraft?.updatedAt ?? timestamp(),
    entries: [
      {
        id: `${job.id}-outreach-subject`,
        label: "Subject line",
        body: `${job.title} application from ${candidateProfile.name}`,
        helperText: "Keep the subject plain and role-specific.",
        sourceEvidenceIds: [],
      },
      {
        id: `${job.id}-outreach-opening`,
        label: "Opening note",
        body: `I recently reviewed the ${job.title} opportunity at ${job.company} and prepared a tailored application because the role sits close to my background in ${matchLine}.`,
        helperText: "One sentence is enough. State why this role is relevant now.",
        sourceEvidenceIds: primary ? [primary.id] : evidenceIds,
      },
      {
        id: `${job.id}-outreach-value`,
        label: "Why me",
        body: `The strongest overlap is ${fitLine.toLowerCase()}, supported by work such as ${primary?.title ?? "my recent architecture leadership"} and ${secondary?.title ?? "a second linked example"}.`,
        helperText: "Keep this factual. Do not over-explain the whole CV.",
        sourceEvidenceIds: [primary?.id, secondary?.id].filter(Boolean),
      },
      {
        id: `${job.id}-outreach-close`,
        label: "Close and next step",
        body: `If the role is still active, I would be glad to share the tailored CV and compare notes on where my experience could be most relevant.`,
        helperText: "End with a simple invitation, not a hard sell.",
        sourceEvidenceIds: tertiary ? [tertiary.id] : evidenceIds,
      },
    ],
    checklist: buildChecklist(workspace),
    evidenceIds,
    generationMode: safestMode,
    generationNotes: [
      "Use only for higher-value roles where a short direct note could help.",
      "Keep the message under roughly 120 words when pasted into email or LinkedIn.",
      "Sound like a focused candidate, not a bulk outreach workflow.",
    ],
    lastGeneratedAt: existingDraft?.lastGeneratedAt ?? timestamp(),
    recommendedUse: "Optional. Best used for strategic roles where a direct note could improve response rate.",
  };
}

function buildMaterialPrompt({ draft, evidence, job, workspace }) {
  return [
    `You are generating grounded ${workspace.replaceAll("_", " ")} content for a job application workspace.`,
    "Return concise, professional copy only. Do not invent background or company knowledge that is not in context.",
    `Job: ${job.title} at ${job.company}`,
    `Role summary: ${job.summary}`,
    `Worth applying: ${draft.summary}`,
    `Evidence: ${evidence.map((item) => `${item.title}: ${item.bullet}`).join(" | ")}`,
    `Current structure: ${draft.entries.map((item) => `${item.label}: ${item.body}`).join(" || ")}`,
    "Improve the wording while staying grounded in the supplied evidence and the role.",
  ].join("\n");
}

function isValidGeneratedMaterial(generated, draft) {
  return (
    generated &&
    typeof generated.title === "string" &&
    typeof generated.summary === "string" &&
    typeof generated.recommendedUse === "string" &&
    Array.isArray(generated.generationNotes) &&
    Array.isArray(generated.entries) &&
    generated.entries.length === draft.entries.length
  );
}

async function maybeEnhanceMaterialDraft(draft, { evidence, job, workspace }) {
  if (!isOpenAiConfigured()) {
    return draft;
  }

  try {
    const generated = await createStructuredResponse({
      model: process.env.OPENAI_MODEL_EDITING ?? "gpt-5-mini",
      name: "applyflow_material_authoring",
      schema: MATERIAL_SCHEMA,
      input: buildMaterialPrompt({ draft, evidence, job, workspace }),
    });

    if (!isValidGeneratedMaterial(generated, draft)) {
      return draft;
    }

    const entries = draft.entries.map((entry, index) => ({
      ...entry,
      body: normalizeSentence(generated.entries[index]?.body || entry.body),
      helperText: normalizeSentence(generated.entries[index]?.helperText || entry.helperText),
    }));

    return {
      ...draft,
      title: normalizeSentence(generated.title) || draft.title,
      summary: normalizeSentence(generated.summary) || draft.summary,
      recommendedUse:
        normalizeSentence(generated.recommendedUse) || draft.recommendedUse,
      generationNotes:
        generated.generationNotes
          .map((item) => normalizeSentence(item))
          .filter(Boolean)
          .slice(0, 4) || draft.generationNotes,
      entries,
    };
  } catch {
    return draft;
  }
}

export async function generateMaterialDraftContent({
  existingDraft = null,
  job,
  mode = "grounded_only",
  relatedVersion,
  workspace,
}) {
  const analysis = buildDeterministicJobAnalysis(job, relatedVersion);
  const evidence = chooseEvidence(job, relatedVersion, workspace);
  const deterministic = buildDeterministicMaterialDraft({
    analysis,
    existingDraft,
    job,
    mode,
    relatedVersion,
    workspace,
  });
  const enhanced = await maybeEnhanceMaterialDraft(deterministic, {
    evidence,
    job,
    workspace,
  });

  return {
    ...enhanced,
    evidenceIds: deterministic.evidenceIds,
    generationMode: mode,
    lastGeneratedAt: timestamp(),
    updatedAt: timestamp(),
    status: existingDraft?.status ?? "not_started",
  };
}
