import { candidateProfile } from "@/data/mockData";
import type { Job, ResumeVersion } from "@/types";
import type {
  ChatMessage,
  CollaborationMode,
  CvEvidenceItem,
  DraftChangeRecord,
  DraftSection,
  DraftSectionKey,
  LiveDraft,
  StudioSuggestion,
  StudioTab,
  SuggestionDecision,
  SuggestionEvidenceLink,
} from "@/features/cv-studio/types";

const evidenceLibrary = candidateProfile.evidenceLibrary as CvEvidenceItem[];

export const studioPromptPresets = [
  "Make this more aligned to integration strategy",
  "Emphasize architecture leadership over hands-on delivery",
  "Keep all edits grounded in my real experience",
  "Rewrite these bullets for enterprise architecture tone",
  "Bring out platform modernization and API governance",
  "Make the summary better suited for an investment platform role",
];

const sectionTitleToKey: Record<string, DraftSectionKey> = {
  "Professional Summary": "summary",
  "Key Skills": "skills",
  "Selected Experience": "experience",
  "Selected Impact": "impact",
};

function unique(values: string[]) {
  return Array.from(new Set(values));
}

function findEvidenceById(id: string) {
  return evidenceLibrary.find((item) => item.id === id);
}

function buildEvidenceLinks(ids: string[], reason: string): SuggestionEvidenceLink[] {
  return ids.map((evidenceId) => ({ evidenceId, reason }));
}

export function getStudioEvidence(job: Job, relatedVersion: ResumeVersion) {
  const lowerRoleText = `${job.title} ${job.summary} ${job.requiredSkills.join(" ")} ${job.keySkills.join(" ")}`.toLowerCase();

  return evidenceLibrary.filter((item) => {
    if (item.tags.some((tag) => lowerRoleText.includes(tag.toLowerCase()))) {
      return true;
    }

    return relatedVersion.keywords.some((keyword) =>
      item.bullet.toLowerCase().includes(keyword.toLowerCase()),
    );
  });
}

export function getStudioSuggestions(job: Job, relatedVersion: ResumeVersion): StudioSuggestion[] {
  const evidence = getStudioEvidence(job, relatedVersion);

  const hasTag = (tag: string) =>
    evidence.some((item) => item.tags.some((itemTag) => itemTag === tag));

  const suggestions: StudioSuggestion[] = [
    {
      id: "summary-platform-modernization",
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
      section: "skills",
      type: "Align Skills Section to Job Brief",
      priority: "high",
      lane: "role_fit",
      title: "Pull API governance and enterprise integration into the visible skills layer",
      rationale:
        "Those concepts are already in your evidence base and show up repeatedly in the target role. They should be visible without keyword stuffing.",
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

  const filteredSuggestions =
    job.workflowStage === "imported" || relatedVersion.readiness === "draft"
      ? suggestions.filter(
      (suggestion) => suggestion.confidence !== "adjacent" && suggestion.id !== "section-order",
        )
      : suggestions;

  const priorityWeight = {
    featured: 0,
    high: 1,
    supporting: 2,
  };

  return [...filteredSuggestions].sort((left, right) => {
    if (priorityWeight[left.priority] !== priorityWeight[right.priority]) {
      return priorityWeight[left.priority] - priorityWeight[right.priority];
    }
    if (left.confidence !== right.confidence) {
      return left.confidence === "grounded" ? -1 : 1;
    }
    return left.title.localeCompare(right.title);
  });
}

export function getDefaultStudioTab(stage: Job["workflowStage"]): StudioTab {
  if (stage === "cv_in_progress") return "ai-collaboration";
  if (stage === "cv_ready" || stage === "applied") return "working-draft";
  return "role-context";
}

export function isStudioTab(value: string | null): value is StudioTab {
  return value === "role-context" || value === "ai-collaboration" || value === "working-draft";
}

export function createStudioMessages(
  company: string,
  mode: CollaborationMode,
  isCautious: boolean,
): ChatMessage[] {
  return [
    {
      id: "assistant-1",
      role: "assistant",
      content: isCautious
        ? `I have reviewed the ${company} brief, but this role still needs a cautious editing posture. I will only surface grounded edits and avoid strong assumptions.`
        : `I have reviewed the ${company} brief against your current baseline CV. The strongest path is to foreground integration strategy, architecture leadership, and role-adjacent platform work before making cosmetic edits.`,
    },
    {
      id: "user-1",
      role: "user",
      content:
        mode === "grounded_only"
          ? "Keep every suggestion grounded in the evidence already present in my CV."
          : "Use grounded evidence first, but you can also surface careful adjacency if it improves role fit.",
    },
    {
      id: "assistant-2",
      role: "assistant",
      content:
        "Understood. Nothing enters the working draft until you approve it, and every accepted change will keep a clear evidence trail.",
    },
  ];
}

export function deriveDirective(prompt: string) {
  const lower = prompt.toLowerCase();

  if (lower.includes("integration")) return "Bias toward integration strategy and interface governance.";
  if (lower.includes("leadership")) return "Push architecture leadership and decision ownership higher.";
  if (lower.includes("grounded") || lower.includes("real experience")) return "Keep all edits grounded in verified evidence only.";
  if (lower.includes("enterprise architecture")) return "Adjust tone toward enterprise architecture framing.";
  if (lower.includes("investment platform")) return "Increase investment-platform adjacency language carefully.";
  if (lower.includes("api governance")) return "Increase API governance and enterprise integration terminology.";

  return "Refine the working draft for stronger role fit while keeping evidence explicit.";
}

export function buildAssistantReply(
  prompt: string,
  company: string,
  mode: CollaborationMode,
) {
  const lower = prompt.toLowerCase();

  if (lower.includes("integration")) {
    return `I have shifted the ${company} recommendations toward integration strategy, interfaces, and architecture governance.`;
  }
  if (lower.includes("leadership")) {
    return "I have pushed more leadership and governance language into the draft plan without changing the underlying claims.";
  }
  if (lower.includes("grounded") || lower.includes("real experience")) {
    return "I will keep every proposed change tied to visible CV evidence only.";
  }
  if (lower.includes("investment platform")) {
    return "I have framed the Bloomberg and Charles River work as investment-platform adjacency rather than direct product ownership.";
  }
  if (mode === "grounded_only") {
    return `I captured that instruction for ${company}. The queue remains in grounded-only mode.`;
  }

  return `I captured that instruction for ${company} and adjusted the collaboration direction.`;
}

function makeChange(
  id: string,
  section: DraftSectionKey,
  before: string,
  after: string,
  label: string,
  evidenceLinks: SuggestionEvidenceLink[],
): DraftChangeRecord {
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

export function buildLiveDraft(args: {
  decisions: Record<string, SuggestionDecision>;
  directives: string[];
  job: Job;
  mode: CollaborationMode;
  suggestions: StudioSuggestion[];
}): LiveDraft {
  const { decisions, directives, job, mode, suggestions } = args;

  let summary = candidateProfile.summary;
  const baseSummary = candidateProfile.summary;

  let keySkills = [...candidateProfile.coreSkills];
  const baseKeySkills = [...candidateProfile.coreSkills];

  let selectedBullets = [...candidateProfile.workingDraftBullets];
  const baseBullets = [...candidateProfile.workingDraftBullets];

  let selectedImpact = [...candidateProfile.selectedImpact];
  const baseImpact = [...candidateProfile.selectedImpact];

  let sectionOrder = [
    "Professional Summary",
    "Key Skills",
    "Selected Experience",
    "Selected Impact",
  ];

  const acceptedChanges: DraftChangeRecord[] = [];
  const recentActivity = [
    `Loaded ${job.title} against the active baseline CV.`,
    mode === "grounded_only"
      ? "Grounded-only mode active."
      : "Adjacency mode allowed where the evidence is still credible.",
    "Candidate remains editor of record.",
  ];

  const acceptedSuggestion = (id: string) => decisions[id] === "accepted";

  if (acceptedSuggestion("summary-platform-modernization")) {
    const after =
      "Senior solution architect focused on platform modernization, integration strategy, and architecture governance across regulated financial-services environments. Brings a practical record of aligning APIs, interface models, and stakeholder decisions across enterprise change.";
    summary = after;
    acceptedChanges.push(
      makeChange(
        "change-summary-platform",
        "summary",
        baseSummary,
        after,
        "Summary reframed around platform modernization and integration strategy.",
        suggestions.find((item) => item.id === "summary-platform-modernization")?.evidenceLinks ?? [],
      ),
    );
  }

  if (acceptedSuggestion("leadership-governance")) {
    const before = baseBullets[0];
    const after =
      "Owned architecture direction for cross-platform integration capabilities, setting governance guardrails, decision forums, and target-state interfaces across institutional client environments.";
    selectedBullets = [after, ...selectedBullets.slice(1)];
    acceptedChanges.push(
      makeChange(
        "change-leadership-governance",
        "experience",
        before,
        after,
        "Lead experience now emphasizes architecture leadership and governance.",
        suggestions.find((item) => item.id === "leadership-governance")?.evidenceLinks ?? [],
      ),
    );
  }

  if (acceptedSuggestion("api-governance-skills")) {
    const after = unique([
      ...keySkills,
      "API Governance",
      "Architecture Governance",
      "Platform Resilience",
      ...job.keySkills,
    ]);
    keySkills = after;
    acceptedChanges.push(
      makeChange(
        "change-api-governance-skills",
        "skills",
        baseKeySkills.join(" / "),
        after.join(" / "),
        "Skills now surface API governance and enterprise integration more clearly.",
        suggestions.find((item) => item.id === "api-governance-skills")?.evidenceLinks ?? [],
      ),
    );
  }

  if (acceptedSuggestion("regulated-delivery")) {
    const before = baseImpact[0];
    const after =
      "Pulled regulated delivery, workflow-sensitive platform change, and architecture-control examples into the first-page impact narrative.";
    selectedImpact = [after, ...selectedImpact.slice(1)];
    acceptedChanges.push(
      makeChange(
        "change-regulated-delivery",
        "impact",
        before,
        after,
        "Impact section now surfaces regulated delivery and platform-control work earlier.",
        suggestions.find((item) => item.id === "regulated-delivery")?.evidenceLinks ?? [],
      ),
    );
  }

  if (acceptedSuggestion("investment-platform-adjacency")) {
    const before = selectedBullets[1];
    const after =
      "Led technical discovery and solution design for client programs integrating Bloomberg with Aladdin, SimCorp, and Charles River, giving the draft stronger investment-platform adjacency without overstating direct product ownership.";
    selectedBullets = [selectedBullets[0], after, ...selectedBullets.slice(2)];
    acceptedChanges.push(
      makeChange(
        "change-investment-platform-adjacency",
        "experience",
        before,
        after,
        "Experience now frames Bloomberg ecosystem work as investment-platform adjacency.",
        suggestions.find((item) => item.id === "investment-platform-adjacency")?.evidenceLinks ?? [],
      ),
    );
  }

  if (acceptedSuggestion("section-order")) {
    sectionOrder = [
      "Professional Summary",
      "Selected Experience",
      "Key Skills",
      "Selected Impact",
    ];
    acceptedChanges.push(
      makeChange(
        "change-section-order",
        "experience",
        "Professional Summary / Key Skills / Selected Experience / Selected Impact",
        sectionOrder.join(" / "),
        "Working draft now prioritizes selected experience before the broader skills inventory.",
        suggestions.find((item) => item.id === "section-order")?.evidenceLinks ?? [],
      ),
    );
  }

  if (directives.length > 0) {
    const latest = directives[0];
    recentActivity.unshift(`Latest collaboration directive: ${latest}`);

    if (latest.includes("integration strategy")) {
      summary =
        "Senior solution architect focused on integration strategy, interface governance, and platform modernization across regulated enterprise environments.";
    }

    if (latest.includes("decision ownership")) {
      selectedBullets[0] =
        "Owned architecture direction and stakeholder decision-making across cross-platform integration programs, ensuring target-state choices remained grounded and executable.";
    }

    if (latest.includes("investment-platform adjacency")) {
      selectedImpact = [
        "Brought Bloomberg ecosystem and investment-platform adjacency forward without inflating product claims.",
        ...selectedImpact.slice(1),
      ];
    }
  }

  if (acceptedChanges.length > 0) {
    recentActivity.unshift(
      `${acceptedChanges.length} approved change${acceptedChanges.length > 1 ? "s" : ""} reflected in the live draft.`,
    );
  }

  return {
    summary,
    baseSummary,
    keySkills,
    baseKeySkills,
    selectedBullets,
    baseBullets,
    selectedImpact,
    baseImpact,
    sectionOrder,
    acceptedChanges,
    recentActivity,
  };
}

export function buildDraftSections(liveDraft: LiveDraft): DraftSection[] {
  const groupedChanges = (section: DraftSectionKey) =>
    liveDraft.acceptedChanges.filter((item) => item.section === section);

  const draftSections: DraftSection[] = [
    {
      key: "summary",
      title: "Professional Summary",
      current: [liveDraft.summary],
      base: [liveDraft.baseSummary],
      changed: liveDraft.summary !== liveDraft.baseSummary,
      changes: groupedChanges("summary"),
    },
    {
      key: "skills",
      title: "Key Skills",
      current: liveDraft.keySkills,
      base: liveDraft.baseKeySkills,
      changed: liveDraft.keySkills.join(" ") !== liveDraft.baseKeySkills.join(" "),
      changes: groupedChanges("skills"),
    },
    {
      key: "experience",
      title: "Selected Experience",
      current: liveDraft.selectedBullets,
      base: liveDraft.baseBullets,
      changed: liveDraft.selectedBullets.join(" ") !== liveDraft.baseBullets.join(" "),
      changes: groupedChanges("experience"),
    },
    {
      key: "impact",
      title: "Selected Impact",
      current: liveDraft.selectedImpact,
      base: liveDraft.baseImpact,
      changed: liveDraft.selectedImpact.join(" ") !== liveDraft.baseImpact.join(" "),
      changes: groupedChanges("impact"),
    },
  ];

  const sectionMap = Object.fromEntries(
    draftSections.map((section) => [section.key, section]),
  ) as Record<DraftSectionKey, DraftSection>;

  return liveDraft.sectionOrder
    .map((title) => sectionTitleToKey[title])
    .filter((key): key is DraftSectionKey => Boolean(key))
    .map((key) => sectionMap[key]);
}

export function getEvidenceMeta(link: SuggestionEvidenceLink) {
  const evidence = findEvidenceById(link.evidenceId);
  return evidence
    ? `${evidence.title}${evidence.company ? ` / ${evidence.company}` : ""}`
    : link.reason;
}
