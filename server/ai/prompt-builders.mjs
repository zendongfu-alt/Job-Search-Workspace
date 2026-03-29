export function buildAnalysisPrompt({ evidence, job, relatedVersion }) {
  return [
    "You are helping a job-search workflow product produce grounded role analysis.",
    "Only use the provided candidate evidence and role context.",
    "Do not invent experience. If evidence is thin, lower confidence and recommend caution.",
    "",
    "ROLE",
    JSON.stringify(
      {
        title: job.title,
        company: job.company,
        summary: job.summary,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        workflowStage: job.workflowStage,
        surfacedReason: job.surfacedReason,
        strongestFitSignal: job.strongestFitSignal,
      },
      null,
      2,
    ),
    "",
    "CURRENT VERSION",
    JSON.stringify(
      relatedVersion
        ? {
            name: relatedVersion.name,
            readiness: relatedVersion.readiness,
            highlights: relatedVersion.highlights,
            changes: relatedVersion.changes,
            keywords: relatedVersion.keywords,
          }
        : null,
      null,
      2,
    ),
    "",
    "CANDIDATE EVIDENCE",
    JSON.stringify(
      evidence.map((item) => ({
        id: item.id,
        title: item.title,
        company: item.company,
        bullet: item.bullet,
        tags: item.tags,
      })),
      null,
      2,
    ),
  ].join("\n");
}

export function buildSuggestionPrompt({ analysis, evidence, job, mode, relatedVersion }) {
  return [
    "You are helping produce grounded CV edit suggestions for a job-search workflow product.",
    "Every suggestion must stay grounded in the provided evidence.",
    "Use adjacency only when explicitly allowed and only if it is careful.",
    `Mode: ${mode}`,
    "",
    "ROLE",
    JSON.stringify(
      {
        title: job.title,
        company: job.company,
        summary: job.summary,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        workflowStage: job.workflowStage,
      },
      null,
      2,
    ),
    "",
    "ANALYSIS",
    JSON.stringify(analysis, null, 2),
    "",
    "CURRENT VERSION",
    JSON.stringify(
      relatedVersion
        ? {
            name: relatedVersion.name,
            highlights: relatedVersion.highlights,
            changes: relatedVersion.changes,
            keywords: relatedVersion.keywords,
          }
        : null,
      null,
      2,
    ),
    "",
    "CANDIDATE EVIDENCE",
    JSON.stringify(
      evidence.map((item) => ({
        id: item.id,
        title: item.title,
        company: item.company,
        bullet: item.bullet,
        tags: item.tags,
      })),
      null,
      2,
    ),
  ].join("\n");
}

export function buildDraftPatchPrompt({
  currentDraftSections,
  job,
  selectedSuggestions,
}) {
  return [
    "You are applying grounded CV edits for a job-search workflow product.",
    "Use only the selected suggestions and keep all edits conservative and recruiter-readable.",
    "Return only section updates for the provided draft sections.",
    "",
    "ROLE",
    JSON.stringify(
      {
        title: job.title,
        company: job.company,
        summary: job.summary,
      },
      null,
      2,
    ),
    "",
    "CURRENT DRAFT SECTIONS",
    JSON.stringify(currentDraftSections, null, 2),
    "",
    "SELECTED SUGGESTIONS",
    JSON.stringify(
      selectedSuggestions.map((item) => ({
        id: item.id,
        section: item.section,
        title: item.title,
        rationale: item.rationale,
        suggestedText: item.suggestedText,
        evidenceLinks: item.evidenceLinks,
      })),
      null,
      2,
    ),
  ].join("\n");
}
