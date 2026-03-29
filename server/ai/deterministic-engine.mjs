import { candidateProfile } from "../bootstrap-data.mjs";

function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value) {
  return normalize(value)
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function includesSkill(signalCorpus, phrase) {
  const normalizedPhrase = normalize(phrase);
  if (!normalizedPhrase) return false;
  if (signalCorpus.includes(normalizedPhrase)) return true;

  const tokens = tokenize(phrase);
  return tokens.some((token) => signalCorpus.includes(token));
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function buildSignalCorpus(job, relatedVersion) {
  return normalize(
    [
      candidateProfile.summary,
      ...candidateProfile.summaryLines,
      ...candidateProfile.coreSkills,
      ...candidateProfile.evidenceLibrary.map(
        (item) => `${item.title} ${item.bullet} ${item.tags.join(" ")}`,
      ),
      ...(relatedVersion?.highlights ?? []),
      ...(relatedVersion?.changes ?? []),
      ...(relatedVersion?.keywords ?? []),
      job.strongestFitSignal,
      job.summary,
    ].join(" "),
  );
}

function findEvidenceByIds(ids) {
  return candidateProfile.evidenceLibrary.filter((item) => ids.includes(item.id));
}

function buildEvidenceLinks(ids, reason) {
  return ids.map((evidenceId) => ({ evidenceId, reason }));
}

function pickStrengths(job) {
  const roleTerms = normalize(
    `${job.title} ${job.summary} ${(job.requiredSkills ?? []).join(" ")} ${(job.keySkills ?? []).join(" ")}`,
  );

  return candidateProfile.evidenceLibrary
    .filter((item) => item.tags.some((tag) => roleTerms.includes(normalize(tag))))
    .slice(0, 3)
    .map((item) => item.title);
}

function buildUpdateSuggestions(job, missingSkills) {
  const suggestions = new Set();

  if (missingSkills.length > 0) {
    suggestions.add(`Add grounded evidence or phrasing for ${missingSkills[0]}.`);
  }
  if ((job.requiredSkills ?? []).some((skill) => /api|integration|interface/i.test(skill))) {
    suggestions.add("Pull API governance and enterprise integration language into the visible CV sections.");
  }
  if (
    (job.requiredSkills ?? []).some((skill) =>
      /lead|stakeholder|governance|architecture/i.test(skill),
    )
  ) {
    suggestions.add("Promote architecture leadership and stakeholder decision ownership earlier in the draft.");
  }
  if ((job.requiredSkills ?? []).some((skill) => /cloud|azure|aws/i.test(skill))) {
    suggestions.add("Make cloud and target-state platform modernization evidence more explicit.");
  }
  if (suggestions.size === 0) {
    suggestions.add("Tighten the summary and top experience bullets around the strongest role-fit signals.");
  }

  return Array.from(suggestions).slice(0, 4);
}

function isThinRole(job) {
  return (
    String(job.summary ?? "").length < 90 &&
    (job.requiredSkills?.length ?? 0) < 3 &&
    (job.fitReasons?.length ?? 0) < 2
  );
}

export function buildDeterministicJobAnalysis(job, relatedVersion) {
  const requiredSkills = job.requiredSkills ?? [];
  const signalCorpus = buildSignalCorpus(job, relatedVersion);
  const matchedSkills = requiredSkills.filter((skill) =>
    includesSkill(signalCorpus, skill),
  );
  const missingSkills = requiredSkills.filter(
    (skill) => !matchedSkills.includes(skill),
  );
  const strengths = pickStrengths(job);
  const risks = unique([...(job.riskNotes ?? []), ...missingSkills.map((skill) => `Evidence is still thin for ${skill}.`)]).slice(0, 4);
  const cvUpdateSuggestions = buildUpdateSuggestions(job, missingSkills);

  const roleContextThin = isThinRole(job);
  let worthApplying = "hold";
  if (!roleContextThin && job.matchScore >= 85 && missingSkills.length <= 1) {
    worthApplying = "strong_yes";
  } else if (!roleContextThin && job.matchScore >= 72 && missingSkills.length <= 3) {
    worthApplying = "conditional_yes";
  }

  const recommendationLabel =
    worthApplying === "strong_yes"
      ? job.workflowStage === "cv_ready"
        ? "Worth applying now"
        : "Worth applying after this CV pass"
      : worthApplying === "conditional_yes"
        ? "Worth applying if you tighten the CV first"
        : "Keep in review";

  const recommendationReason =
    worthApplying === "strong_yes"
      ? "The role aligns well with the current CV evidence and needs limited adjustment before submission."
      : worthApplying === "conditional_yes"
        ? "There is a credible fit, but the CV should close a few specific gaps before this role gets focused effort."
        : "The role context is still too weak or too thin to justify deeper CV work yet.";

  const comparisonSummary =
    matchedSkills.length > 0
      ? `${matchedSkills.length}/${requiredSkills.length || 1} required skill signals are already visible in the current CV baseline.`
      : "The current CV baseline does not yet expose enough matching signals for this role.";

  return {
    jobId: job.id,
    matchedSkills,
    missingSkills,
    strengths,
    risks,
    worthApplying,
    recommendationLabel,
    recommendationReason,
    comparisonSummary,
    cvUpdateSuggestions,
    automationReady:
      worthApplying !== "hold" &&
      ["reviewed", "cv_in_progress", "cv_ready", "applied"].includes(job.workflowStage),
  };
}

export function getStudioEvidence(job, relatedVersion) {
  const lowerRoleText = normalize(
    `${job.title} ${job.summary} ${(job.requiredSkills ?? []).join(" ")} ${(job.keySkills ?? []).join(" ")}`,
  );

  return candidateProfile.evidenceLibrary.filter((item) => {
    if (item.tags.some((tag) => lowerRoleText.includes(normalize(tag)))) {
      return true;
    }

    return (relatedVersion?.keywords ?? []).some((keyword) =>
      item.bullet.toLowerCase().includes(keyword.toLowerCase()),
    );
  });
}

export function buildDeterministicSuggestions(job, relatedVersion, mode = "allow_adjacency") {
  const evidence = getStudioEvidence(job, relatedVersion);
  const hasTag = (tag) =>
    evidence.some((item) => item.tags.some((itemTag) => itemTag === tag));

  const suggestions = [
    {
      id: "summary-platform-modernization",
      jobId: job.id,
      section: "summary",
      type: "Rewrite Summary",
      priority: "featured",
      lane: "high_impact",
      title: "Reframe summary around platform modernization and integration strategy",
      rationale:
        "The first paragraph should connect your architecture leadership to platform modernization and interface governance before the reader gets into detail.",
      suggestedText:
        "Lead with platform modernization, architecture governance, and integration decision-making rather than a broad generalist description.",
      editPrompt:
        `Rewrite the summary for ${job.title} with stronger integration strategy and platform modernization language, while staying grounded.`,
      changeLabel: "Summary now foregrounds platform modernization and integration strategy.",
      confidence: "grounded",
      evidenceLinks: buildEvidenceLinks(
        ["evidence-bloomberg-stp-link", "evidence-api-cloud"],
        "These examples justify integration strategy and platform modernization language in the summary.",
      ),
    },
    {
      id: "leadership-governance",
      jobId: job.id,
      section: "experience",
      type: "Strengthen Architecture Leadership",
      priority: "high",
      lane: "high_impact",
      title: "Strengthen leadership tone in the architecture bullet",
      rationale:
        "The draft shows delivery credibility, but the role asks for senior ownership and governance posture. That should be visible earlier.",
      suggestedText:
        "Emphasize architecture review cadence, cross-functional decision ownership, and senior stakeholder direction in the lead experience block.",
      editPrompt:
        "Rewrite the lead experience bullet to emphasize architecture leadership, governance cadence, and stakeholder direction.",
      changeLabel: "Selected experience now foregrounds architecture leadership and governance.",
      confidence: "grounded",
      evidenceLinks: buildEvidenceLinks(
        ["evidence-emea-leadership", "evidence-working-draft-architecture-direction"],
        "These items support stronger leadership and governance language.",
      ),
    },
    {
      id: "api-governance-skills",
      jobId: job.id,
      section: "skills",
      type: "Align Skills Section to Job Brief",
      priority: "high",
      lane: "role_fit",
      title: "Pull API governance and enterprise integration into the visible skills layer",
      rationale:
        "Those concepts are already in the evidence base and show up repeatedly in the target role. They should be visible without keyword stuffing.",
      suggestedText:
        "Add API governance, enterprise integration, architecture governance, and platform resilience to the skills section where the evidence already exists.",
      editPrompt:
        "Align the visible skills section with API governance and enterprise integration language already supported by my CV.",
      changeLabel: "Key skills now reflect API governance and enterprise integration more clearly.",
      confidence: "grounded",
      evidenceLinks: buildEvidenceLinks(
        ["evidence-api-cloud", "evidence-bloomberg-stp-link"],
        "These examples support API governance and enterprise integration terminology.",
      ),
    },
    {
      id: "regulated-delivery",
      jobId: job.id,
      section: "impact",
      type: "Pull Forward Relevant Domain Experience",
      priority: "high",
      lane: "role_fit",
      title: "Pull regulated delivery and workflow-sensitive platform work closer to the top",
      rationale:
        "The role is adjacent to regulated financial and platform change. Bringing that evidence forward improves relevance without inventing domain claims.",
      suggestedText:
        "Bring regulated delivery, workflow-sensitive platforms, and architecture control examples into the first-page impact layer.",
      editPrompt:
        "Pull my regulated delivery and platform-control examples higher, but keep the claims tightly grounded.",
      changeLabel: "Impact section now surfaces regulated delivery and platform-control work earlier.",
      confidence: "grounded",
      evidenceLinks: buildEvidenceLinks(
        ["evidence-regulated-platforms", "evidence-working-draft-discovery"],
        "These items justify regulated delivery and workflow-sensitive platform language.",
      ),
    },
    {
      id: "investment-platform-adjacency",
      jobId: job.id,
      section: "experience",
      type: "Position Adjacent Domain Experience",
      priority: "supporting",
      lane: "role_fit",
      title: "Frame Bloomberg and Charles River work for investment-platform adjacency",
      rationale:
        "The role reads closer to investment-platform architecture than generic enterprise integration. Your Bloomberg ecosystem work supports that adjacency if framed carefully.",
      suggestedText:
        "Reference Aladdin, SimCorp, and Charles River integration work as proof of investment-platform adjacency without overstating ownership.",
      editPrompt:
        "Make the experience section better suited to an investment-platform role using only evidence already in my CV.",
      changeLabel: "Experience now frames Bloomberg ecosystem work as investment-platform adjacency.",
      confidence: hasTag("investment platforms") ? "grounded" : "adjacent",
      evidenceLinks: buildEvidenceLinks(
        ["evidence-client-solution-design", "evidence-working-draft-discovery"],
        "These items support careful investment-platform adjacency framing.",
      ),
    },
    {
      id: "section-order",
      jobId: job.id,
      section: "experience",
      type: "Reorder Sections for Role Fit",
      priority: "supporting",
      lane: "polish",
      title: "Show selected experience before the broader skills inventory",
      rationale:
        "For senior roles, relevant proof points are more persuasive than a long taxonomy. Put evidence before inventory.",
      suggestedText:
        "Recommend order: Professional Summary, Selected Experience, Key Skills, Selected Impact.",
      editPrompt:
        "Reorder the draft so the most relevant evidence appears before the broader skills inventory.",
      changeLabel: "Working draft now prioritizes role-relevant evidence ahead of inventory.",
      confidence: "grounded",
      evidenceLinks: buildEvidenceLinks(
        ["evidence-working-draft-architecture-direction"],
        "This evidence is strong enough to justify moving experience higher.",
      ),
    },
  ];

  const collaborationEligible = ["reviewed", "cv_in_progress", "cv_ready", "applied"].includes(
    job.workflowStage,
  );

  const filtered = suggestions
    .filter((suggestion) => suggestion.evidenceLinks.length > 0)
    .filter((suggestion) =>
      mode === "grounded_only" ? suggestion.confidence !== "adjacent" : true,
    )
    .filter((suggestion) =>
      collaborationEligible ? true : suggestion.confidence === "grounded",
    );

  const priorityWeight = { featured: 0, high: 1, supporting: 2 };
  return [...filtered].sort((left, right) => {
    if (priorityWeight[left.priority] !== priorityWeight[right.priority]) {
      return priorityWeight[left.priority] - priorityWeight[right.priority];
    }
    if (left.confidence !== right.confidence) {
      return left.confidence === "grounded" ? -1 : 1;
    }
    return left.title.localeCompare(right.title);
  });
}

function buildBaseDraft() {
  return {
    sectionOrder: [
      "Professional Summary",
      "Key Skills",
      "Selected Experience",
      "Selected Impact",
    ],
    sections: {
      summary: {
        key: "summary",
        title: "Professional Summary",
        current: [candidateProfile.summary],
        base: [candidateProfile.summary],
        changed: false,
        changes: [],
      },
      skills: {
        key: "skills",
        title: "Key Skills",
        current: [...candidateProfile.coreSkills],
        base: [...candidateProfile.coreSkills],
        changed: false,
        changes: [],
      },
      experience: {
        key: "experience",
        title: "Selected Experience",
        current: [...candidateProfile.workingDraftBullets],
        base: [...candidateProfile.workingDraftBullets],
        changed: false,
        changes: [],
      },
      impact: {
        key: "impact",
        title: "Selected Impact",
        current: [...candidateProfile.selectedImpact],
        base: [...candidateProfile.selectedImpact],
        changed: false,
        changes: [],
      },
    },
  };
}

function createChangeRecord(id, section, before, after, label, evidenceLinks) {
  return {
    id,
    section,
    status: "accepted",
    before,
    after,
    evidenceLinks,
    label,
  };
}

export function applyDeterministicSuggestionPatches({
  currentDraftSections,
  relatedVersion,
  selectedSuggestions,
}) {
  const baseDraft = buildBaseDraft();
  const sectionMap = Object.fromEntries(
    (currentDraftSections?.length ? currentDraftSections : Object.values(baseDraft.sections)).map((section) => [
      section.key,
      {
        ...section,
        current: [...section.current],
        base: [...section.base],
        changes: [...(section.changes ?? [])],
      },
    ]),
  );

  const patches = [];
  let sectionOrder = [...baseDraft.sectionOrder];

  for (const suggestion of selectedSuggestions) {
    if (suggestion.id === "summary-platform-modernization") {
      const before = sectionMap.summary.current[0];
      const after =
        "Senior solution architect focused on platform modernization, integration strategy, and architecture governance across regulated financial-services environments. Brings a practical record of aligning APIs, interface models, and stakeholder decisions across enterprise change.";
      sectionMap.summary.current = [after];
      const change = createChangeRecord(
        "change-summary-platform",
        "summary",
        before,
        after,
        suggestion.changeLabel,
        suggestion.evidenceLinks,
      );
      sectionMap.summary.changed = true;
      sectionMap.summary.changes = unique([...sectionMap.summary.changes, change]);
      patches.push({
        section: "summary",
        before,
        after,
        suggestionIds: [suggestion.id],
      });
    }

    if (suggestion.id === "leadership-governance") {
      const before = sectionMap.experience.current[0];
      const after =
        "Owned architecture direction for cross-platform integration capabilities, setting governance guardrails, decision forums, and target-state interfaces across institutional client environments.";
      sectionMap.experience.current = [after, ...sectionMap.experience.current.slice(1)];
      const change = createChangeRecord(
        "change-leadership-governance",
        "experience",
        before,
        after,
        suggestion.changeLabel,
        suggestion.evidenceLinks,
      );
      sectionMap.experience.changed = true;
      sectionMap.experience.changes = [...sectionMap.experience.changes, change];
      patches.push({
        section: "experience",
        before,
        after,
        suggestionIds: [suggestion.id],
      });
    }

    if (suggestion.id === "api-governance-skills") {
      const before = sectionMap.skills.current.join(" / ");
      const nextSkills = unique([
        ...sectionMap.skills.current,
        "API Governance",
        "Architecture Governance",
        "Platform Resilience",
        ...relatedVersion.keywords,
      ]);
      const after = nextSkills.join(" / ");
      sectionMap.skills.current = nextSkills;
      const change = createChangeRecord(
        "change-api-governance-skills",
        "skills",
        before,
        after,
        suggestion.changeLabel,
        suggestion.evidenceLinks,
      );
      sectionMap.skills.changed = true;
      sectionMap.skills.changes = [...sectionMap.skills.changes, change];
      patches.push({
        section: "skills",
        before,
        after,
        suggestionIds: [suggestion.id],
      });
    }

    if (suggestion.id === "regulated-delivery") {
      const before = sectionMap.impact.current[0];
      const after =
        "Pulled regulated delivery, workflow-sensitive platform change, and architecture-control examples into the first-page impact narrative.";
      sectionMap.impact.current = [after, ...sectionMap.impact.current.slice(1)];
      const change = createChangeRecord(
        "change-regulated-delivery",
        "impact",
        before,
        after,
        suggestion.changeLabel,
        suggestion.evidenceLinks,
      );
      sectionMap.impact.changed = true;
      sectionMap.impact.changes = [...sectionMap.impact.changes, change];
      patches.push({
        section: "impact",
        before,
        after,
        suggestionIds: [suggestion.id],
      });
    }

    if (suggestion.id === "investment-platform-adjacency") {
      const before = sectionMap.experience.current[1];
      const after =
        "Led technical discovery and solution design for client programs integrating Bloomberg with Aladdin, SimCorp, and Charles River, giving the draft stronger investment-platform adjacency without overstating direct product ownership.";
      sectionMap.experience.current = [
        sectionMap.experience.current[0],
        after,
        ...sectionMap.experience.current.slice(2),
      ];
      const change = createChangeRecord(
        "change-investment-platform-adjacency",
        "experience",
        before,
        after,
        suggestion.changeLabel,
        suggestion.evidenceLinks,
      );
      sectionMap.experience.changed = true;
      sectionMap.experience.changes = [...sectionMap.experience.changes, change];
      patches.push({
        section: "experience",
        before,
        after,
        suggestionIds: [suggestion.id],
      });
    }

    if (suggestion.id === "section-order") {
      sectionOrder = [
        "Professional Summary",
        "Selected Experience",
        "Key Skills",
        "Selected Impact",
      ];
      patches.push({
        section: "experience",
        before: baseDraft.sectionOrder.join(" / "),
        after: sectionOrder.join(" / "),
        suggestionIds: [suggestion.id],
      });
    }
  }

  const orderedKeys = {
    "Professional Summary": "summary",
    "Key Skills": "skills",
    "Selected Experience": "experience",
    "Selected Impact": "impact",
  };

  const updatedDraftSections = sectionOrder.map((title) => sectionMap[orderedKeys[title]]);
  return { patches, updatedDraftSections };
}

export function buildEvidenceMap(evidenceLinks) {
  return evidenceLinks.map((link) => {
    const evidence = findEvidenceByIds([link.evidenceId])[0];
    return {
      ...link,
      evidenceTitle: evidence?.title ?? link.evidenceId,
    };
  });
}
