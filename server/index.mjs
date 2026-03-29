import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import express from "express";
import dotenv from "dotenv";
import { google } from "googleapis";
import {
  createInitialWorkspaceState,
  initialApplications,
  initialResumeVersions,
} from "./bootstrap-data.mjs";
import {
  ensureJobMaterialDrafts,
  regenerateMaterialDraft,
  saveMaterialDraft,
} from "./materials-service.mjs";
import { getJobAnalysis } from "./ai/analysis-service.mjs";
import { applySuggestionPatches } from "./ai/draft-service.mjs";
import { getCvSuggestions } from "./ai/suggestion-service.mjs";

dotenv.config();

const app = express();
app.use(express.json());

const SERVER_PORT = Number(process.env.APPLYFLOW_SERVER_PORT ?? 8787);
const CLIENT_ORIGIN = process.env.APPLYFLOW_CLIENT_ORIGIN ?? "http://127.0.0.1:5173";
const GOOGLE_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ??
  `http://127.0.0.1:${SERVER_PORT}/api/integrations/gmail/callback`;
const STORE_DIR = path.join(process.cwd(), ".local");
const STORE_PATH = path.join(STORE_DIR, "gmail-store.json");
const GMAIL_SCOPE = ["https://www.googleapis.com/auth/gmail.readonly"];
let storeIoQueue = Promise.resolve();

const SENDER_ALLOWLIST = [
  "jobs.totaljobsmail.com",
  "emails.efinancialcareers.com",
  "glassdoor.com",
];

const KEYWORD_ALLOWLIST = [
  "recommendation",
  "new jobs",
  "jobs picked for you",
  "architect",
  "solution architect",
  "enterprise architect",
  "integration architect",
  "technical architect",
];

const HTML_ENTITY_MAP = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"',
  shy: "",
  zwnj: "",
};

function createDefaultStore() {
  return {
    account: null,
    importedEmails: [],
    importedJobs: [],
    lastSyncSummary: null,
    workspace: createInitialWorkspaceState(),
  };
}

async function ensureStore() {
  await fs.mkdir(STORE_DIR, { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    await fs.writeFile(
      STORE_PATH,
      JSON.stringify(createDefaultStore(), null, 2),
      "utf8",
    );
  }
}

function withStoreIo(task) {
  const run = storeIoQueue.then(task, task);
  storeIoQueue = run.catch(() => undefined);
  return run;
}

async function readStore() {
  return withStoreIo(async () => {
    await ensureStore();
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const store = JSON.parse(raw);
    return migrateStore(store);
  });
}

async function writeStore(store) {
  return withStoreIo(async () => {
    await ensureStore();
    await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
  });
}

function requireGoogleConfig() {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    const error = new Error(
      "Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
    );
    error.statusCode = 400;
    throw error;
  }
}

function createOAuthClient() {
  requireGoogleConfig();
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
  );
}

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
  response.setHeader("Access-Control-Allow-Credentials", "true");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
}

app.use((request, response, next) => {
  setCorsHeaders(response);
  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }

  next();
});

function sanitizeAccount(account) {
  if (!account) return null;

  return {
    id: account.id,
    provider: account.provider,
    email: account.email,
    status: account.status,
    lastSyncedAt: account.lastSyncedAt,
  };
}

function sanitizeImportedEmail(email) {
  return {
    id: email.id,
    accountId: email.accountId,
    gmailMessageId: email.gmailMessageId,
    gmailThreadId: email.gmailThreadId,
    sender: email.sender,
    subject: email.subject,
    snippet: email.snippet,
    receivedAt: email.receivedAt,
    isUnread: email.isUnread,
    labels: email.labels,
    parseStatus: email.parseStatus,
    roleBrief: email.roleBrief,
    importConfidence: email.importConfidence,
    extractedJobIds: email.extractedJobIds,
    mailboxUrl: email.mailboxUrl,
    candidateJobPreview: email.candidateJobPreview ?? null,
  };
}

function publicSyncSummary(summary) {
  return (
    summary ?? {
      syncedCount: 0,
      createdJobCount: 0,
      needsReviewCount: 0,
      skippedCount: 0,
      lastSyncedAt: null,
    }
  );
}

function extractHeader(payload, name) {
  return (
    payload?.headers?.find(
      (header) => header.name?.toLowerCase() === name.toLowerCase(),
    )?.value ?? ""
  );
}

function decodeBase64Url(value) {
  if (!value) return "";
  return Buffer.from(
    value.replace(/-/g, "+").replace(/_/g, "/"),
    "base64",
  ).toString("utf8");
}

function stripHtml(html) {
  return normalizeText(
    html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim(),
  );
}

function extractBodyText(payload) {
  if (!payload) return "";

  const directData = payload.body?.data ? decodeBase64Url(payload.body.data) : "";
  const mimeType = payload.mimeType ?? "";

  if (directData && mimeType.includes("text/plain")) {
    return directData;
  }

  if (directData && mimeType.includes("text/html")) {
    return stripHtml(directData);
  }

  if (payload.parts?.length) {
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
  }

  return directData ? stripHtml(directData) : "";
}

function normalizeWhitespace(value) {
  return value.replace(/\s+/g, " ").trim();
}

function decodeHtmlEntities(value) {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (full, entity) => {
    if (entity.startsWith("#x")) {
      const parsed = Number.parseInt(entity.slice(2), 16);
      return Number.isNaN(parsed) ? " " : String.fromCodePoint(parsed);
    }

    if (entity.startsWith("#")) {
      const parsed = Number.parseInt(entity.slice(1), 10);
      return Number.isNaN(parsed) ? " " : String.fromCodePoint(parsed);
    }

    return HTML_ENTITY_MAP[entity.toLowerCase()] ?? " ";
  });
}

function normalizeText(value) {
  return normalizeWhitespace(
    decodeHtmlEntities(String(value ?? ""))
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
      .replace(/[\u200B-\u200F\u2060\uFEFF]/g, " ")
      .replace(/(?:Íâ€Œ|â€Œ|Â|Ã|�)+/g, " ")
      .replace(/(?:\s*&#8199;\s*&#847;\s*)+/gi, " ")
      .replace(/(?:\s*&shy;\s*)+/gi, " ")
      .replace(/(?:\s*[\u00AD]\s*)+/g, " ")
      .replace(/\b(?:manage all your subscriptions|unsubscribe from this email)\b[\s\S]*$/i, " ")
      .replace(/\b(?:facebook|youtube|twitter|blog):\s*https?:\/\/\S+/gi, " ")
      .replace(/https?:\/\/\S+/gi, (url) => url.replace(/[),.;]+$/, ""))
      .replace(/\s{2,}/g, " "),
  );
}

function getSenderDomain(sender) {
  const match = sender.match(/<([^>]+)>/);
  const email = match ? match[1] : sender;
  return email.split("@")[1]?.toLowerCase() ?? "";
}

function extractTextLines(text) {
  return normalizeText(text)
    .split(/[\n\r]+/)
    .map((line) => normalizeWhitespace(line))
    .filter((line) => line.length >= 4 && line.length <= 120);
}

function takeBrief(text, maxLength = 180) {
  const lines = extractTextLines(text);
  const firstContentLine =
    lines.find(
      (line) =>
        !looksLikeJobTitle(line) &&
        !/^(apply now|read the full job description|top skills|skills|salary|permanent|contract)$/i.test(
          line,
        ),
    ) ?? "";

  return normalizeWhitespace(firstContentLine).slice(0, maxLength);
}

function deriveImportConfidence({
  company,
  location,
  parseStatus,
  roleBrief,
  summary,
  subject,
  title,
}) {
  if (parseStatus !== "parsed") {
    return "needs_review";
  }

  const normalizedTitle = normalizeWhitespace(title ?? "");
  const normalizedSubject = normalizeWhitespace(subject ?? "").toLowerCase();
  const normalizedRoleBrief = normalizeWhitespace(roleBrief ?? "");
  const normalizedSummary = takeBrief(summary ?? "", 240);
  const subjectLooksLikeDigest =
    normalizedSubject.includes('jobs picked for you') ||
    normalizedSubject.includes('new "') ||
    normalizedSubject.includes(" jobs in ") ||
    normalizedSubject.includes("latest jobs");

  if (
    !normalizedTitle ||
    !company ||
    !looksLikeJobTitle(normalizedTitle) ||
    normalizedTitle.toLowerCase().includes("advert only") ||
    normalizedRoleBrief.includes("Source matched, but role context is still thin")
  ) {
    return "needs_review";
  }

  let score = 0;
  if (location && location !== "Location not stated") score += 1;
  if (normalizedSummary.length >= 110) score += 1;
  if (normalizedRoleBrief.length >= 110) score += 1;
  if (!subjectLooksLikeDigest) score += 1;
  if (normalizedSummary.split(" ").length >= 18) score += 1;

  if (score >= 4) {
    return "workflow_ready";
  }

  if (score >= 2) {
    return "parsed_preview_only";
  }

  return "needs_review";
}

function buildRoleBrief({ company, summary, title }) {
  const summaryLine = takeBrief(summary);
  const prefix = company ? `${title} / ${company}` : title;

  if (!summaryLine) {
    return `${prefix}. Source matched, but role context is still thin and needs review before CV work.`;
  }

  return `${prefix}. ${summaryLine}`.slice(0, 220);
}

function canPromoteJobToWorkflowReady(job, email) {
  if (!job || !email) {
    return false;
  }

  const hasStructuredRole =
    normalizeWhitespace(job.title ?? "").length > 0 &&
    normalizeWhitespace(job.company ?? "").length > 0 &&
    normalizeWhitespace(job.location ?? "") !== "Location not stated";
  const hasUsefulSummary = takeBrief(job.summary ?? "", 240).length >= 96;
  const hasRoleDepth =
    (job.requiredSkills?.length ?? 0) >= 3 ||
    (job.fitReasons?.length ?? 0) >= 2 ||
    (job.responsibilities?.length ?? 0) >= 2;
  const briefIsStable = !normalizeWhitespace(email.roleBrief ?? "").includes(
    "Source matched, but role context is still thin",
  );

  return (
    hasStructuredRole &&
    hasUsefulSummary &&
    hasRoleDepth &&
    briefIsStable &&
    (job.importConfidence === "workflow_ready" || email.importConfidence === "workflow_ready")
  );
}

function migrateImportedEmail(email) {
  const snippet = normalizeText(email.snippet ?? "");
  const bodyText = normalizeText(email.bodyText ?? "");
  const candidateJobPreview = email.candidateJobPreview
    ? {
        ...email.candidateJobPreview,
        title: normalizeText(email.candidateJobPreview.title ?? ""),
        company: normalizeText(email.candidateJobPreview.company ?? ""),
        location: normalizeText(email.candidateJobPreview.location ?? ""),
      }
    : null;

  const importConfidence =
    email.importConfidence ??
    deriveImportConfidence({
      company: candidateJobPreview?.company,
      location: candidateJobPreview?.location,
      parseStatus: email.parseStatus,
      roleBrief:
        email.roleBrief ??
        buildRoleBrief({
          company: candidateJobPreview?.company ?? "",
          summary: snippet || bodyText,
          title: candidateJobPreview?.title ?? normalizeText(email.subject ?? ""),
        }),
      summary: snippet || bodyText,
      subject: email.subject,
      title: candidateJobPreview?.title,
    });

  return {
    ...email,
    sender: normalizeText(email.sender ?? ""),
    subject: normalizeText(email.subject ?? ""),
    snippet,
    bodyText,
    candidateJobPreview,
    importConfidence,
    roleBrief:
      email.roleBrief ??
      buildRoleBrief({
        company: candidateJobPreview?.company ?? "",
        summary: snippet || bodyText,
        title: candidateJobPreview?.title ?? normalizeText(email.subject ?? ""),
      }),
  };
}

function migrateImportedJob(job, importedEmails) {
  if (job.source !== "Gmail Import") {
    return job;
  }

  const email =
    importedEmails.find(
      (item) => item.id === job.importMetadata?.importedEmailId,
    ) ?? null;
  const canPromote = canPromoteJobToWorkflowReady(job, email);
  const importConfidence =
    job.workflowStage === "reviewed" || job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready"
      ? canPromote || job.workflowStage === "cv_in_progress" || job.workflowStage === "cv_ready"
        ? "workflow_ready"
        : "parsed_preview_only"
      : job.importConfidence ?? email?.importConfidence ?? "parsed_preview_only";
  const recommendedNextAction =
    job.workflowStage === "cv_in_progress"
      ? "Continue Draft"
      : job.workflowStage === "cv_ready"
        ? "Final Review"
        : job.workflowStage === "applied"
          ? "View Application"
          : importConfidence === "workflow_ready"
            ? "Start CV Collaboration"
            : job.workflowStage === "reviewed"
              ? "Continue review"
              : "Review role";

  return {
    ...job,
    summary: takeBrief(job.summary || job.whyPursue || job.surfacedReason, 220),
    surfacedReason: takeBrief(job.surfacedReason || job.summary || "", 160),
    strongestFitSignal: takeBrief(job.strongestFitSignal || job.summary || "", 140),
    recommendedNextAction,
    importConfidence,
  };
}

function migrateStore(store) {
  const importedEmails = (store.importedEmails ?? []).map(migrateImportedEmail);
  return {
    ...createDefaultStore(),
    ...store,
    importedEmails,
    importedJobs: (store.importedJobs ?? []).map((job) => migrateImportedJob(job, importedEmails)),
    workspace: {
      ...createInitialWorkspaceState(),
      ...(store.workspace ?? {}),
      applications:
        store.workspace?.applications?.length > 0
          ? store.workspace.applications.map(migrateApplication)
          : initialApplications.map(migrateApplication),
      resumeVersions:
        store.workspace?.resumeVersions?.length > 0
          ? store.workspace.resumeVersions
          : initialResumeVersions,
      materialDrafts: store.workspace?.materialDrafts ?? [],
      jobOverrides: store.workspace?.jobOverrides ?? {},
    },
  };
}

function addDaysToIso(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString();
}

function getDefaultNextAction(status) {
  return {
    to_apply: "Submit the application package manually",
    applied: "Watch for recruiter response and plan follow-up",
    interview: "Prepare interview examples and confirm logistics",
    rejected: "Capture feedback and archive learnings",
    offer: "Review offer scope and prepare response",
  }[status];
}

function getDefaultFollowUpDate(status, baseDate) {
  if (status === "rejected") return null;
  return {
    to_apply: addDaysToIso(baseDate, 2),
    applied: addDaysToIso(baseDate, 7),
    interview: addDaysToIso(baseDate, 3),
    offer: addDaysToIso(baseDate, 2),
  }[status];
}

function migrateApplication(application) {
  return {
    ...application,
    followUpDate:
      application.followUpDate ??
      getDefaultFollowUpDate(
        application.status ?? "applied",
        application.lastUpdated ?? application.dateApplied ?? timestamp(),
      ),
    lastInteraction:
      application.lastInteraction ??
      (application.status === "to_apply"
        ? null
        : application.lastUpdated ?? application.dateApplied ?? null),
    manualApplyConfirmed:
      application.manualApplyConfirmed ?? application.status !== "to_apply",
    nextAction:
      application.nextAction ?? getDefaultNextAction(application.status ?? "applied"),
    packageSummary:
      application.packageSummary ??
      (application.workflowStage === "cv_ready"
        ? "CV ready and waiting for manual submission."
        : "Application submitted with the current package."),
  };
}

function mergeJobSnapshot(store, jobSnapshot) {
  if (!jobSnapshot) return null;
  return {
    ...jobSnapshot,
    ...(store.workspace?.jobOverrides?.[jobSnapshot.id] ?? {}),
  };
}

function getStoredJob(store, jobId, jobSnapshot = null) {
  const importedJob = store.importedJobs.find((item) => item.id === jobId);
  if (importedJob) {
    return {
      ...importedJob,
      ...(store.workspace?.jobOverrides?.[jobId] ?? {}),
    };
  }
  return mergeJobSnapshot(store, jobSnapshot);
}

function requireJob(store, jobId, jobSnapshot = null) {
  const job = getStoredJob(store, jobId, jobSnapshot);
  if (!job) {
    const error = new Error("Job not found.");
    error.statusCode = 404;
    throw error;
  }
  return job;
}

function getRelatedVersionFromStore(store, job) {
  return (
    store.workspace.resumeVersions.find((version) => version.id === job.linkedResumeVersionId) ??
    store.workspace.resumeVersions.find((version) => version.linkedJobIds.includes(job.id)) ??
    store.workspace.resumeVersions[0] ??
    null
  );
}

function setJobOverride(store, jobId, patch) {
  store.workspace.jobOverrides = {
    ...(store.workspace.jobOverrides ?? {}),
    [jobId]: {
      ...(store.workspace.jobOverrides?.[jobId] ?? {}),
      ...patch,
    },
  };
}

function timestamp() {
  return new Date().toISOString();
}

function sanitizeWorkspace(store) {
  return {
    applications: store.workspace.applications,
    jobOverrides: store.workspace.jobOverrides,
    materialDrafts: store.workspace.materialDrafts ?? [],
    resumeVersions: store.workspace.resumeVersions,
  };
}

function getMaterialDraftsForJob(store, jobId) {
  return (store.workspace.materialDrafts ?? []).filter((draft) => draft.jobId === jobId);
}

function buildPackageSummary(job, version, materialDrafts) {
  const readyMaterials = materialDrafts.filter((draft) => draft.status === "ready");
  const inProgressMaterials = materialDrafts.filter((draft) => draft.status === "draft");

  const materialLabels = readyMaterials
    .map((draft) => {
      return {
        cover_letter: "cover letter",
        form_prep: "form prep",
        outreach: "outreach",
      }[draft.workspace];
    })
    .filter(Boolean);

  if (!version) {
    return "No linked CV package yet.";
  }

  if (readyMaterials.length > 0) {
    return `${version.name} is ready with ${materialLabels.join(", ")} prepared.`;
  }

  if (inProgressMaterials.length > 0) {
    return `${version.name} is linked; supporting materials are still being prepared.`;
  }

  return `${version.name} is linked and ready for manual submission.`;
}

function createVersionFromRequest({ acceptedChanges, job, keywords, name, note, readiness, sections, workflowStage }) {
  return {
    id: `cv-generated-${Date.now()}`,
    name,
    targetRole: job?.title ?? "Role-specific CV",
    lastEdited: timestamp(),
    readiness: readiness ?? "reviewing",
    workflowStage: workflowStage ?? "cv_in_progress",
    editorNote: note,
    highlights:
      Array.isArray(sections?.summary) && sections.summary.length > 0
        ? sections.summary.slice(0, 2)
        : acceptedChanges.slice(0, 2),
    changes: acceptedChanges.length > 0 ? acceptedChanges : [job?.recommendedNextAction ?? "Continue review"],
    keywords: Array.from(new Set(keywords)).slice(0, 8),
    linkedJobIds: job ? [job.id] : [],
  };
}

function getResolvedJob(store, jobId) {
  return getStoredJob(store, jobId, null);
}

async function getAnalysisForStoreJob(store, job) {
  const relatedVersion = getRelatedVersionFromStore(store, job);
  const analysis = await getJobAnalysis({ job, relatedVersion });
  return { analysis, relatedVersion };
}

function saveCvVersionToStore(store, {
  acceptedChanges = [],
  jobId,
  jobSnapshot,
  keywords = [],
  name,
  note = "Saved from ApplyFlow.",
  sections = null,
}) {
  const job = jobId ? requireJob(store, jobId, jobSnapshot) : mergeJobSnapshot(store, jobSnapshot);
  const version = createVersionFromRequest({
    acceptedChanges,
    job,
    keywords,
    name,
    note,
    readiness: "reviewing",
    sections,
    workflowStage: "cv_in_progress",
  });

  store.workspace.resumeVersions = [version, ...store.workspace.resumeVersions];
  if (job) {
    setJobOverride(store, job.id, {
      linkedResumeVersionId: version.id,
      recommendedNextAction: "Continue refining the saved draft",
      status: "interested",
      workflowStage: "cv_in_progress",
    });
  }

  return {
    job: job ? { ...job, ...(store.workspace.jobOverrides[job.id] ?? {}) } : null,
    version,
  };
}

function markJobReadyInStore(store, {
  acceptedChanges = [],
  jobId,
  jobSnapshot,
  keywords = [],
  sections = null,
  versionName,
}) {
  const job = requireJob(store, jobId, jobSnapshot);
  let version =
    store.workspace.resumeVersions.find(
      (item) => item.linkedJobIds.includes(job.id) && item.name === versionName,
    ) ?? null;

  if (!version) {
    version = createVersionFromRequest({
      acceptedChanges,
      job,
      keywords,
      name: versionName || `${job.company} ${job.title} Draft`,
      note: "Tailored version saved and marked ready for submission.",
      readiness: "ready",
      sections,
      workflowStage: "cv_ready",
    });
    store.workspace.resumeVersions = [version, ...store.workspace.resumeVersions];
  } else {
    version = {
      ...version,
      changes: acceptedChanges.length > 0 ? acceptedChanges : version.changes,
      editorNote: "Tailored version saved and marked ready for submission.",
      keywords: Array.from(new Set([...version.keywords, ...keywords])).slice(0, 8),
      lastEdited: timestamp(),
      readiness: "ready",
      workflowStage: "cv_ready",
    };
    store.workspace.resumeVersions = store.workspace.resumeVersions.map((item) =>
      item.id === version.id ? version : item,
    );
  }

  setJobOverride(store, job.id, {
    linkedResumeVersionId: version.id,
    recommendedNextAction: "Apply via job link",
    status: "ready_to_apply",
    workflowStage: "cv_ready",
  });

  return {
    job: { ...job, ...(store.workspace.jobOverrides[job.id] ?? {}) },
    version,
  };
}

function recordJobApplicationInStore(store, { jobId, jobSnapshot, sourceUrl }) {
  const job = requireJob(store, jobId, jobSnapshot);
  const version = getRelatedVersionFromStore(store, job);
  const materialDrafts = getMaterialDraftsForJob(store, job.id);
  if (!version) {
    const error = new Error("No related CV version found for this job.");
    error.statusCode = 400;
    throw error;
  }

  const appliedAt = timestamp();
  const existing = store.workspace.applications.find((item) => item.jobId === job.id) ?? null;
  const application = existing
    ? {
        ...existing,
        dateApplied: existing.dateApplied || appliedAt,
        followUpDate: existing.followUpDate ?? addDaysToIso(appliedAt, 7),
        lastInteraction: appliedAt,
        lastUpdated: appliedAt,
        manualApplyConfirmed: true,
        nextAction: existing.nextAction || "Watch for recruiter response and plan follow-up",
        notes: existing.notes || "Application submitted from ApplyFlow.",
        packageSummary: buildPackageSummary(job, version, materialDrafts),
        resumeVersionId: version.id,
        resumeVersionName: version.name,
        status: "applied",
        workflowStage: "applied",
      }
    : {
        id: `app-${job.id}-${Date.now()}`,
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        dateApplied: appliedAt,
        resumeVersionId: version.id,
        resumeVersionName: version.name,
        source: job.source,
        status: "applied",
        workflowStage: "applied",
        lastUpdated: appliedAt,
        lastInteraction: appliedAt,
        followUpDate: addDaysToIso(appliedAt, 7),
        nextAction: "Watch for recruiter response and plan follow-up",
        packageSummary: buildPackageSummary(job, version, materialDrafts),
        manualApplyConfirmed: true,
        notes: sourceUrl
          ? `Submitted via original listing: ${sourceUrl}`
          : "Application submitted from ApplyFlow.",
      };

  store.workspace.applications = [
    application,
    ...store.workspace.applications.filter((item) => item.id !== application.id),
  ];
  setJobOverride(store, job.id, {
    recommendedNextAction: "Track response and follow-up",
    status: "applied",
    workflowStage: "applied",
  });

  return {
    application,
    job: { ...job, ...(store.workspace.jobOverrides[job.id] ?? {}) },
    result: {
      applicationId: application.id,
      appliedAt,
      jobId: job.id,
      status: application.status,
    },
  };
}

function updateApplicationStatusInStore(
  store,
  applicationId,
  {
    followUpDate = null,
    lastInteraction = null,
    nextAction,
    notes = "",
    packageSummary,
    status,
  },
) {
  const current = store.workspace.applications.find((item) => item.id === applicationId);
  if (!current) {
    const error = new Error("Application not found.");
    error.statusCode = 404;
    throw error;
  }

  const updated = {
    ...current,
    followUpDate,
    lastInteraction:
      typeof lastInteraction === "string"
        ? lastInteraction
        : status === "to_apply"
          ? null
          : current.lastInteraction ?? current.lastUpdated,
    lastUpdated: timestamp(),
    manualApplyConfirmed: status !== "to_apply",
    nextAction:
      typeof nextAction === "string" && nextAction.trim().length > 0
        ? nextAction
        : getDefaultNextAction(status),
    notes,
    packageSummary:
      typeof packageSummary === "string" && packageSummary.trim().length > 0
        ? packageSummary
        : current.packageSummary,
    status,
    workflowStage: status === "to_apply" ? "cv_ready" : "applied",
  };

  store.workspace.applications = store.workspace.applications.map((item) =>
    item.id === updated.id ? updated : item,
  );
  setJobOverride(store, updated.jobId, {
    recommendedNextAction:
      status === "to_apply" ? "Apply via job link" : updated.nextAction,
    status: status === "to_apply" ? "ready_to_apply" : "applied",
    workflowStage: status === "to_apply" ? "cv_ready" : "applied",
  });

  return updated;
}

function getResolvedImportConfidence(job, importedEmail) {
  return job.importConfidence ?? importedEmail?.importConfidence ?? "parsed_preview_only";
}

function buildToolRoleContext(store, job) {
  const importedEmailId = job.importMetadata?.importedEmailId;
  const importedEmail = importedEmailId
    ? store.importedEmails.find((item) => item.id === importedEmailId) ?? null
    : null;
  const relatedVersion = getRelatedVersionFromStore(store, job);
  const applications = store.workspace.applications.filter((item) => item.jobId === job.id);
  const materialDrafts = getMaterialDraftsForJob(store, job.id);

  return {
    applications,
    importedEmail: importedEmail
      ? {
          ...sanitizeImportedEmail(importedEmail),
          importConfidence: getResolvedImportConfidence(job, importedEmail),
        }
      : null,
    job,
    materialDrafts,
    relatedVersion,
  };
}

function extractUrls(text) {
  return Array.from(text.matchAll(/https?:\/\/[^\s"'<>]+/gi)).map((match) => match[0]);
}

function looksLikeJobTitle(value) {
  const lower = value.toLowerCase();
  return (
    lower.includes("architect") ||
    lower.includes("technical lead") ||
    lower.includes("solution engineer")
  );
}

function deriveMatchScore(text) {
  const lower = text.toLowerCase();
  let score = 70;

  if (lower.includes("enterprise architect")) score += 12;
  if (lower.includes("solution architect")) score += 10;
  if (lower.includes("integration architect")) score += 10;
  if (lower.includes("platform")) score += 5;
  if (lower.includes("cloud")) score += 4;
  if (lower.includes("api")) score += 4;

  return Math.min(96, score);
}

function extractKeywordSkills(text) {
  const lower = text.toLowerCase();
  const keywordMap = [
    ["Azure", "azure"],
    ["AWS", "aws"],
    ["APIs", "api"],
    ["Integration Strategy", "integration"],
    ["Enterprise Architecture", "enterprise architect"],
    ["Solution Architecture", "solution architect"],
    ["Platform Modernization", "platform"],
    ["Cloud Governance", "cloud governance"],
    ["Event-Driven Systems", "event-driven"],
  ];

  const matches = keywordMap
    .filter(([, keyword]) => lower.includes(keyword))
    .map(([label]) => label);

  return matches.length > 0
    ? matches.slice(0, 5)
    : ["Architecture Leadership", "Platform Strategy"];
}

function isRelevantEmail({ bodyText, sender, snippet, subject }) {
  const senderDomain = getSenderDomain(sender);
  const lower = `${subject}\n${snippet}\n${bodyText}`.toLowerCase();

  if (SENDER_ALLOWLIST.some((domain) => senderDomain.includes(domain))) {
    return true;
  }

  return KEYWORD_ALLOWLIST.some((keyword) => lower.includes(keyword));
}

function parseCandidateJob({ bodyText, receivedAt, sender, snippet, subject }) {
  const cleanedSubject = normalizeText(subject);
  const cleanedSnippet = normalizeText(snippet);
  const cleanedBody = normalizeText(bodyText);
  const combinedText = `${cleanedSubject}\n${cleanedSnippet}\n${cleanedBody}`;
  const lines = extractTextLines(cleanedBody);
  const urls = extractUrls(cleanedBody);

  let title = "";
  let company = "";
  let location = "";

  const recommendationMatch = cleanedSubject.match(/our recommendation:\s*(.+)$/i);
  if (recommendationMatch) {
    title = normalizeWhitespace(recommendationMatch[1]).replace(/\s*-\s*\d.*$/, "");
  }

  if (!title) {
    const titleLine =
      lines.find((line) => looksLikeJobTitle(line) && !line.toLowerCase().includes("jobs in")) ??
      lines.find((line) => looksLikeJobTitle(line));

    if (titleLine) {
      title = titleLine;
    }
  }

  const atMatch = combinedText.match(/\bat\s+([A-Z][A-Za-z0-9&.,'’\- ]{2,60})/);
  if (atMatch) {
    company = normalizeWhitespace(atMatch[1]);
  }

  if (!company) {
    const titleIndex = lines.findIndex((line) => line === title);
    if (titleIndex >= 0) {
      const nextLine = lines[titleIndex + 1];
      if (
        nextLine &&
        !looksLikeJobTitle(nextLine) &&
        !/remote|hybrid|london|uk|salary|jobs|recommendation/i.test(nextLine)
      ) {
        company = nextLine;
      }
    }
  }

  const locationMatch = combinedText.match(
    /\b(Remote(?:,?\s*UK)?|Hybrid|London,?\s*UK|Manchester,?\s*UK|Bristol,?\s*UK|Canary Wharf,?\s*UK|Stockholm,?\s*SE|Oslo,?\s*NO)\b/i,
  );
  if (locationMatch) {
    location = normalizeWhitespace(locationMatch[1]);
  }

  if (
    cleanedSubject.toLowerCase().includes('new "') &&
    cleanedSubject.toLowerCase().includes(" jobs in ")
  ) {
    const roleBrief = buildRoleBrief({
      company,
      summary: cleanedSnippet || cleanedBody,
      title: title || cleanedSubject.replace(/^.*?"/, "").replace(/".*$/, ""),
    });

    return {
      parseStatus: "needs_review",
      roleBrief,
      importConfidence: "needs_review",
      candidateJobPreview: {
        title: title || cleanedSubject.replace(/^.*?"/, "").replace(/".*$/, ""),
        company: "",
        location,
        source: "Gmail Import",
      },
    };
  }

  if (!title || !looksLikeJobTitle(title) || !company) {
    const roleBrief = buildRoleBrief({
      company,
      summary: cleanedSnippet || cleanedBody,
      title: title || cleanedSubject,
    });

    return {
      parseStatus: "needs_review",
      roleBrief,
      importConfidence: "needs_review",
      candidateJobPreview: {
        title: title || cleanedSubject,
        company,
        location,
        source: "Gmail Import",
      },
    };
  }

  const summary = takeBrief(
    cleanedSnippet ||
      lines.slice(0, 3).join(" ") ||
      `Imported from Gmail alert sent by ${sender}.`,
    220,
  );
  const keySkills = extractKeywordSkills(combinedText);
  const originalUrl = urls[0] ?? null;
  const matchScore = deriveMatchScore(combinedText);
  const importConfidence = deriveImportConfidence({
    company,
    location: location || "Location not stated",
    parseStatus: "parsed",
    roleBrief: buildRoleBrief({ company, summary, title }),
    summary,
    subject: cleanedSubject,
    title,
  });
  const roleBrief = buildRoleBrief({ company, summary, title });

  return {
    parseStatus: "parsed",
    roleBrief,
    importConfidence,
    candidateJobPreview: {
      title,
      company,
      location: location || "Location not stated",
      source: "Gmail Import",
      originalUrl,
    },
    candidateJob: {
      title,
      company,
      location: location || "Location not stated",
      source: "Gmail Import",
      postedDate: receivedAt,
      importedAt: receivedAt,
      status: "new",
      priority: matchScore >= 85 ? "high" : "medium",
      matchScore,
      salaryRange: "Compensation not listed",
      workModel: /remote/i.test(location) ? "Remote" : "Hybrid",
      category: "Email Import",
      summary,
      responsibilities: [
        "Confirm the role scope against the original Gmail message before tailoring the CV.",
        "Review the source listing and validate company, location, and delivery shape.",
      ],
      requiredSkills: keySkills,
      preferredSkills: ["Architecture leadership", "Platform modernization"],
      keySkills,
      fitReasons: [
        "Imported from Gmail because the alert matched architecture-role and job-search signals.",
      ],
      riskNotes: [
        "This role was parsed from an email alert and may need manual validation before deeper CV work.",
      ],
      notes: [
        `Imported from Gmail on ${new Date(receivedAt).toLocaleString("en-GB")}.`,
      ],
      tags: ["Gmail Import", "Needs Validation"],
      originalUrl: originalUrl ?? "https://mail.google.com/mail/u/0/#inbox",
      workflowStage: "imported",
      surfacedReason: roleBrief,
      strongestFitSignal:
        importConfidence === "parsed_preview_only"
          ? "Stable enough to review, but still needs a human checkpoint before CV work."
          : "Validated import ready to move into the workflow.",
      recommendedNextAction: "Review role",
      whyPursue:
        "Treat this as an imported lead. Validate the role details from the original email before starting CV collaboration.",
      importConfidence,
    },
    };
}

function normalizeKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findDuplicateJob(store, candidate) {
  const candidateKey = [
    normalizeKey(candidate.title ?? ""),
    normalizeKey(candidate.company ?? ""),
    normalizeKey(candidate.originalUrl ?? ""),
  ].join("|");

  return store.importedJobs.find((job) => {
    const existingKey = [
      normalizeKey(job.title),
      normalizeKey(job.company),
      normalizeKey(job.originalUrl),
    ].join("|");
    return existingKey === candidateKey;
  });
}

function makeJobFromCandidate(email, candidate) {
  return {
    id: `gmail-job-${email.gmailMessageId}`,
    ...candidate,
    importConfidence: email.importConfidence ?? candidate.importConfidence ?? "parsed_preview_only",
    importMetadata: {
      importChannel: "gmail",
      importedEmailId: email.id,
      sender: email.sender,
      subject: email.subject,
      receivedAt: email.receivedAt,
    },
  };
}

async function getAuthorizedClient() {
  const store = await readStore();
  if (!store.account?.tokens) {
    const error = new Error("Gmail is not connected.");
    error.statusCode = 400;
    throw error;
  }

  const oauth = createOAuthClient();
  oauth.setCredentials(store.account.tokens);
  oauth.on("tokens", async (tokens) => {
    const nextStore = await readStore();
    if (!nextStore.account) return;
    nextStore.account.tokens = {
      ...nextStore.account.tokens,
      ...tokens,
      refresh_token: tokens.refresh_token ?? nextStore.account.tokens.refresh_token,
    };
    await writeStore(nextStore);
  });

  return oauth;
}

async function syncRelevantEmails() {
  const auth = await getAuthorizedClient();
  const gmail = google.gmail({ version: "v1", auth });
  const store = await readStore();

  if (store.account) {
    store.account.status = "syncing";
    await writeStore(store);
  }

  const listResponse = await gmail.users.messages.list({
    userId: "me",
    maxResults: 20,
    q: 'newer_than:30d (architect OR "solution architect" OR "enterprise architect" OR "integration architect" OR recommendation OR "jobs picked for you")',
  });

  const messages = listResponse.data.messages ?? [];
  const workingStore = await readStore();
  let syncedCount = 0;
  let createdJobCount = 0;
  let needsReviewCount = 0;
  let skippedCount = 0;

  for (const message of messages) {
    const fullMessage = await gmail.users.messages.get({
      userId: "me",
      id: message.id,
      format: "full",
    });

    const payload = fullMessage.data.payload;
    const sender = extractHeader(payload, "From");
    const subject = extractHeader(payload, "Subject");
    const receivedAt = new Date(
      Number(fullMessage.data.internalDate ?? Date.now()),
    ).toISOString();
    const bodyText = extractBodyText(payload);
    const snippet = normalizeText(fullMessage.data.snippet ?? "");
    const labels = fullMessage.data.labelIds ?? [];

    if (!isRelevantEmail({ bodyText, sender, snippet, subject })) {
      skippedCount += 1;
      continue;
    }

    const parsed = parseCandidateJob({
      bodyText,
      receivedAt,
      sender,
      snippet,
      subject,
    });

    const email = {
      id: `imported-email-${message.id}`,
      accountId: "gmail-primary",
      gmailMessageId: message.id,
      gmailThreadId: fullMessage.data.threadId ?? message.id,
      sender,
      subject,
      snippet,
      receivedAt,
      isUnread: labels.includes("UNREAD"),
      labels,
      parseStatus: parsed.parseStatus,
      roleBrief: parsed.roleBrief,
      importConfidence: parsed.importConfidence,
      extractedJobIds: [],
      mailboxUrl: `https://mail.google.com/mail/u/0/#all/${fullMessage.data.threadId ?? message.id}`,
      bodyText: normalizeText(bodyText),
      candidateJobPreview: parsed.candidateJobPreview ?? null,
    };

    const existingIndex = workingStore.importedEmails.findIndex(
      (item) => item.gmailMessageId === message.id,
    );
    const existingEmail =
      existingIndex >= 0 ? workingStore.importedEmails[existingIndex] : null;

    email.extractedJobIds = existingEmail?.extractedJobIds ?? [];

    if (parsed.parseStatus === "parsed" && parsed.candidateJob) {
      const duplicate = findDuplicateJob(workingStore, parsed.candidateJob);
      if (duplicate) {
        email.extractedJobIds = [duplicate.id];
        email.importConfidence = duplicate.importConfidence ?? email.importConfidence;
      } else {
        const job = makeJobFromCandidate(email, parsed.candidateJob);
        workingStore.importedJobs.unshift(job);
        email.extractedJobIds = [job.id];
        createdJobCount += 1;
      }
    } else if (parsed.parseStatus === "needs_review") {
      needsReviewCount += 1;
    }

    if (existingIndex >= 0) {
      workingStore.importedEmails[existingIndex] = email;
    } else {
      workingStore.importedEmails.unshift(email);
    }

    syncedCount += 1;
  }

  if (workingStore.account) {
    workingStore.account.status = "connected";
    workingStore.account.lastSyncedAt = new Date().toISOString();
  }

  workingStore.lastSyncSummary = {
    syncedCount,
    createdJobCount,
    needsReviewCount,
    skippedCount,
    lastSyncedAt: new Date().toISOString(),
  };

  await writeStore(workingStore);
  return workingStore.lastSyncSummary;
}

app.get("/api/integrations/gmail/account", async (_request, response, next) => {
  try {
    const store = await readStore();
    response.json({
      account: sanitizeAccount(store.account),
      requiresConfiguration:
        !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET,
      lastSyncSummary: publicSyncSummary(store.lastSyncSummary),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/integrations/gmail/connect", async (_request, response, next) => {
  try {
    const oauth = createOAuthClient();
    response.json({
      authUrl: oauth.generateAuthUrl({
        access_type: "offline",
        scope: GMAIL_SCOPE,
        prompt: "consent",
      }),
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/integrations/gmail/callback", async (request, response) => {
  try {
    const code = request.query.code;
    if (typeof code !== "string") {
      response.redirect(`${CLIENT_ORIGIN}/job-inbox?gmail=error`);
      return;
    }

    const oauth = createOAuthClient();
    const { tokens } = await oauth.getToken(code);
    oauth.setCredentials(tokens);
    const oauth2 = google.oauth2({ auth: oauth, version: "v2" });
    const userInfo = await oauth2.userinfo.get();
    const store = await readStore();

    store.account = {
      id: "gmail-primary",
      provider: "gmail",
      email: userInfo.data.email ?? "unknown@gmail.com",
      status: "connected",
      lastSyncedAt: store.account?.lastSyncedAt ?? null,
      tokens,
    };

    await writeStore(store);
    response.redirect(`${CLIENT_ORIGIN}/job-inbox?gmail=connected`);
  } catch {
    response.redirect(`${CLIENT_ORIGIN}/job-inbox?gmail=error`);
  }
});

app.post("/api/integrations/gmail/sync", async (_request, response, next) => {
  try {
    const summary = await syncRelevantEmails();
    response.json({ summary });
  } catch (error) {
    const store = await readStore();
    if (store.account) {
      store.account.status = "error";
      await writeStore(store);
    }
    next(error);
  }
});

app.get("/api/imported-emails", async (request, response, next) => {
  try {
    const store = await readStore();
    const status = request.query.status;
    const emails = store.importedEmails
      .filter((email) =>
        typeof status === "string" ? email.parseStatus === status : true,
      )
      .sort((left, right) => right.receivedAt.localeCompare(left.receivedAt))
      .map(sanitizeImportedEmail);

    response.json({ importedEmails: emails });
  } catch (error) {
    next(error);
  }
});

app.get("/api/imported-emails/:id", async (request, response, next) => {
  try {
    const store = await readStore();
    const email = store.importedEmails.find((item) => item.id === request.params.id);
    if (!email) {
      response.status(404).json({ error: "Imported email not found." });
      return;
    }

    response.json({ importedEmail: sanitizeImportedEmail(email) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/imported-emails/:id/parse", async (request, response, next) => {
  try {
    const store = await readStore();
    const email = store.importedEmails.find((item) => item.id === request.params.id);
    if (!email) {
      response.status(404).json({ error: "Imported email not found." });
      return;
    }

    const parsed = parseCandidateJob({
      bodyText: email.bodyText ?? "",
      receivedAt: email.receivedAt,
      sender: email.sender,
      snippet: email.snippet,
      subject: email.subject,
    });

    email.parseStatus = parsed.parseStatus;
    email.roleBrief = parsed.roleBrief;
    email.importConfidence = parsed.importConfidence;
    email.candidateJobPreview = parsed.candidateJobPreview ?? null;
    await writeStore(store);

    response.json({ importedEmail: sanitizeImportedEmail(email) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/imported-emails/:id/create-job", async (request, response, next) => {
  try {
    const store = await readStore();
    const email = store.importedEmails.find((item) => item.id === request.params.id);
    if (!email) {
      response.status(404).json({ error: "Imported email not found." });
      return;
    }

    const parsed = parseCandidateJob({
      bodyText: email.bodyText ?? "",
      receivedAt: email.receivedAt,
      sender: email.sender,
      snippet: email.snippet,
      subject: email.subject,
    });

    if (parsed.parseStatus !== "parsed" || !parsed.candidateJob) {
      response.status(400).json({
        error: "This email does not contain a stable job candidate yet.",
      });
      return;
    }

    const duplicate = findDuplicateJob(store, parsed.candidateJob);
    const job = duplicate ?? makeJobFromCandidate(email, parsed.candidateJob);
    if (!duplicate) {
      store.importedJobs.unshift(job);
    }

    email.parseStatus = "parsed";
    email.roleBrief = parsed.roleBrief;
    email.importConfidence = parsed.importConfidence;
    email.candidateJobPreview = parsed.candidateJobPreview ?? null;
    email.extractedJobIds = [job.id];
    await writeStore(store);

    response.json({
      importedEmail: sanitizeImportedEmail(email),
      job,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/imported-emails/:id/ignore", async (request, response, next) => {
  try {
    const store = await readStore();
    const email = store.importedEmails.find((item) => item.id === request.params.id);
    if (!email) {
      response.status(404).json({ error: "Imported email not found." });
      return;
    }

    email.parseStatus = "ignored";
    await writeStore(store);
    response.json({ importedEmail: sanitizeImportedEmail(email) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/:id/review", async (request, response, next) => {
  try {
    const store = await readStore();
    const job = store.importedJobs.find((item) => item.id === request.params.id);
    if (!job) {
      response.status(404).json({ error: "Job not found." });
      return;
    }

    const importedEmailId = job.importMetadata?.importedEmailId;
    let email = null;
    if (importedEmailId) {
      email = store.importedEmails.find((item) => item.id === importedEmailId) ?? null;
    }

    const canPromote = canPromoteJobToWorkflowReady(job, email);

    job.workflowStage = "reviewed";
    job.importConfidence = canPromote ? "workflow_ready" : "parsed_preview_only";
    job.recommendedNextAction = canPromote ? "Start CV Collaboration" : "Continue review";
    job.strongestFitSignal = takeBrief(
      canPromote
        ? job.strongestFitSignal || job.summary || "Reviewed and ready to move into CV work."
        : "Role structure is improving, but the source context is still too thin to start CV work confidently.",
      140,
    );

    if (email) {
      email.importConfidence = canPromote ? "workflow_ready" : "parsed_preview_only";
      email.parseStatus = canPromote ? "parsed" : "needs_review";
      email.roleBrief = canPromote
        ? email.roleBrief
        : takeBrief(
            `${email.roleBrief} Review the original listing before moving into CV collaboration.`,
            220,
          );
    }

    await writeStore(store);
    response.json({ job });
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs", async (request, response, next) => {
  try {
    const store = await readStore();
    const source = request.query.source;
    const importedEmailId = request.query.importedEmailId;

    let jobs = [...store.importedJobs];

    if (typeof source === "string" && source === "gmail") {
      jobs = jobs.filter((job) => job.source === "Gmail Import");
    }

    if (typeof importedEmailId === "string") {
      jobs = jobs.filter(
        (job) => job.importMetadata?.importedEmailId === importedEmailId,
      );
    }

    response.json({ jobs });
  } catch (error) {
    next(error);
  }
});

app.get("/api/workspace", async (_request, response, next) => {
  try {
    const store = await readStore();
    response.json({ workspace: sanitizeWorkspace(store) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/:id/materials/bootstrap", async (request, response, next) => {
  try {
    const store = await readStore();
    const { jobSnapshot } = request.body ?? {};
    const job = requireJob(store, request.params.id, jobSnapshot);
    const drafts = await ensureJobMaterialDrafts(
      store,
      job,
      getRelatedVersionFromStore(store, job),
    );
    await writeStore(store);
    response.json({ drafts });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/:id/materials/:workspace/generate", async (request, response, next) => {
  try {
    const store = await readStore();
    const { jobSnapshot, mode = "grounded_only" } = request.body ?? {};
    const job = requireJob(store, request.params.id, jobSnapshot);
    const draft = await regenerateMaterialDraft(
      store,
      job,
      request.params.workspace,
      getRelatedVersionFromStore(store, job),
      mode,
    );
    await writeStore(store);
    response.json({ draft, workspace: sanitizeWorkspace(store) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/:id/materials/:workspace", async (request, response, next) => {
  try {
    const {
      entries = [],
      evidenceIds = [],
      generationMode = "grounded_only",
      generationNotes = [],
      jobSnapshot,
      lastGeneratedAt = null,
      recommendedUse = "",
      status = "draft",
      summary = "",
      title = "",
      checklist,
    } = request.body ?? {};
    const store = await readStore();
    const job = requireJob(store, request.params.id, jobSnapshot);
    const draft = await saveMaterialDraft(
      store,
      job,
      request.params.workspace,
      getRelatedVersionFromStore(store, job),
      {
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
      },
    );
    await writeStore(store);
    response.json({ draft, workspace: sanitizeWorkspace(store) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/job-analysis", async (request, response, next) => {
  try {
    const { jobId, jobSnapshot } = request.body ?? {};
    if (typeof jobId !== "string") {
      response.status(400).json({ error: "jobId is required." });
      return;
    }

    const store = await readStore();
    const job = requireJob(store, jobId, jobSnapshot);
    const relatedVersion = getRelatedVersionFromStore(store, job);
    const analysis = await getJobAnalysis({ job, relatedVersion });
    response.json({ analysis });
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/cv-suggestions", async (request, response, next) => {
  try {
    const { jobId, jobSnapshot, mode = "grounded_only" } = request.body ?? {};
    if (typeof jobId !== "string") {
      response.status(400).json({ error: "jobId is required." });
      return;
    }

    const store = await readStore();
    const job = requireJob(store, jobId, jobSnapshot);
    if (
      job.source === "Gmail Import" &&
      !["workflow_ready", "cv_in_progress", "cv_ready", "applied"].includes(
        job.importConfidence ?? "parsed_preview_only",
      ) &&
      !["cv_in_progress", "cv_ready", "applied"].includes(job.workflowStage)
    ) {
      response.status(400).json({
        error: "This role must pass review before collaboration suggestions are available.",
      });
      return;
    }

    const relatedVersion = getRelatedVersionFromStore(store, job);
    const suggestions = await getCvSuggestions({ job, mode, relatedVersion });
    response.json({ suggestions });
  } catch (error) {
    next(error);
  }
});

app.post("/api/ai/apply-suggestions", async (request, response, next) => {
  try {
    const { currentDraftSections = [], jobId, jobSnapshot, mode = "grounded_only", suggestionIds } =
      request.body ?? {};
    if (typeof jobId !== "string" || !Array.isArray(suggestionIds)) {
      response.status(400).json({ error: "jobId and suggestionIds are required." });
      return;
    }

    const store = await readStore();
    const job = requireJob(store, jobId, jobSnapshot);
    const relatedVersion = getRelatedVersionFromStore(store, job);
    const result = await applySuggestionPatches({
      currentDraftSections,
      job,
      mode,
      relatedVersion,
      suggestionIds,
    });
    response.json(result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/cv-versions", async (request, response, next) => {
  try {
    const {
      acceptedChanges = [],
      jobId,
      jobSnapshot,
      keywords = [],
      name,
      note = "Saved from ApplyFlow.",
      sections = null,
    } = request.body ?? {};
    if (typeof name !== "string" || name.trim().length === 0) {
      response.status(400).json({ error: "name is required." });
      return;
    }

    const store = await readStore();
    const { version } = saveCvVersionToStore(store, {
      acceptedChanges,
      jobId,
      jobSnapshot,
      keywords,
      name,
      note,
      sections,
    });

    await writeStore(store);
    response.json({ version, workspace: sanitizeWorkspace(store) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/:id/mark-ready", async (request, response, next) => {
  try {
    const {
      acceptedChanges = [],
      jobSnapshot,
      keywords = [],
      sections = null,
      versionName,
    } = request.body ?? {};

    const store = await readStore();
    const { job, version } = markJobReadyInStore(store, {
      acceptedChanges,
      jobId: request.params.id,
      jobSnapshot,
      keywords,
      sections,
      versionName,
    });

    await writeStore(store);
    response.json({
      job,
      version,
      workspace: sanitizeWorkspace(store),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/:id/apply", async (request, response, next) => {
  try {
    const { jobSnapshot, sourceUrl } = request.body ?? {};
    const store = await readStore();
    const { application, result } = recordJobApplicationInStore(store, {
      jobId: request.params.id,
      jobSnapshot,
      sourceUrl,
    });

    await writeStore(store);
    response.json({
      result,
      workspace: sanitizeWorkspace(store),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/applications/:id/status", async (request, response, next) => {
  try {
    const {
      followUpDate = null,
      lastInteraction = null,
      nextAction,
      notes = "",
      packageSummary,
      status,
    } = request.body ?? {};
    if (typeof status !== "string") {
      response.status(400).json({ error: "status is required." });
      return;
    }

    const store = await readStore();
    const updated = updateApplicationStatusInStore(store, request.params.id, {
      followUpDate,
      lastInteraction,
      nextAction,
      notes,
      packageSummary,
      status,
    });
    await writeStore(store);
    response.json({ application: updated, workspace: sanitizeWorkspace(store) });
  } catch (error) {
    next(error);
  }
});

const CHATGPT_TOOL_DEFINITIONS = [
  {
    name: "list_imported_roles",
    title: "List Imported Roles",
    description: "Use this when you need the current imported-role queue or active roles from ApplyFlow.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        limit: { type: "number" },
        workflowStage: { type: "string" },
      },
    },
  },
  {
    name: "get_role_context",
    title: "Get Role Context",
    description: "Use this when you need the full job-centered context for a specific role.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId"],
      properties: {
        jobId: { type: "string" },
      },
    },
  },
  {
    name: "compare_role_to_cv",
    title: "Compare Role To CV",
    description: "Use this when you need worth-to-apply analysis for a specific role.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId"],
      properties: {
        jobId: { type: "string" },
      },
    },
  },
  {
    name: "generate_cv_suggestions",
    title: "Generate CV Suggestions",
    description: "Use this when you need grounded CV tailoring suggestions for a role.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId"],
      properties: {
        jobId: { type: "string" },
        mode: { type: "string", enum: ["grounded_only", "allow_adjacency"] },
      },
    },
  },
  {
    name: "apply_grounded_cv_updates",
    title: "Apply Grounded CV Updates",
    description: "Use this when you want to apply selected CV suggestions and get draft patches.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId", "suggestionIds"],
      properties: {
        jobId: { type: "string" },
        mode: { type: "string", enum: ["grounded_only", "allow_adjacency"] },
        suggestionIds: { type: "array", items: { type: "string" } },
        currentDraftSections: { type: "array" },
      },
    },
  },
  {
    name: "save_cv_version",
    title: "Save CV Version",
    description: "Use this when the user wants to persist a named CV version for a role.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId", "name"],
      properties: {
        jobId: { type: "string" },
        name: { type: "string" },
        acceptedChanges: { type: "array", items: { type: "string" } },
        keywords: { type: "array", items: { type: "string" } },
        note: { type: "string" },
        sections: { type: "object" },
      },
    },
  },
  {
    name: "mark_cv_ready",
    title: "Mark CV Ready",
    description: "Use this when the current tailored CV is ready for manual application.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId"],
      properties: {
        jobId: { type: "string" },
        versionName: { type: "string" },
        acceptedChanges: { type: "array", items: { type: "string" } },
        keywords: { type: "array", items: { type: "string" } },
        sections: { type: "object" },
      },
    },
  },
  {
    name: "record_job_application",
    title: "Record Job Application",
    description: "Use this after manual submission to record the application in ApplyFlow.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId"],
      properties: {
        jobId: { type: "string" },
        sourceUrl: { type: "string" },
      },
    },
  },
  {
    name: "list_applications",
    title: "List Applications",
    description: "Use this when you need the tracked applications board from ApplyFlow.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        limit: { type: "number" },
        status: { type: "string" },
      },
    },
  },
  {
    name: "update_application_status",
    title: "Update Application Status",
    description: "Use this when you need to update follow-up timing, status, or notes on an application.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["applicationId", "status"],
      properties: {
        applicationId: { type: "string" },
        status: { type: "string" },
        followUpDate: { type: "string" },
        lastInteraction: { type: "string" },
        nextAction: { type: "string" },
        notes: { type: "string" },
        packageSummary: { type: "string" },
      },
    },
  },
];

async function invokeChatgptTool(store, name, args = {}) {
  switch (name) {
    case "list_imported_roles": {
      const limit = Math.max(1, Math.min(20, Number(args.limit ?? 10)));
      const workflowStage = typeof args.workflowStage === "string" ? args.workflowStage : null;
      const jobs = store.importedJobs
        .map((job) => getResolvedJob(store, job.id))
        .filter(Boolean)
        .filter((job) => (workflowStage ? job.workflowStage === workflowStage : true))
        .slice(0, limit)
        .map((job) => ({
          id: job.id,
          title: job.title,
          company: job.company,
          workflowStage: job.workflowStage,
          importConfidence: job.importConfidence ?? "parsed_preview_only",
          recommendedNextAction: job.recommendedNextAction,
          originalUrl: job.originalUrl,
        }));
      return { roles: jobs };
    }
    case "get_role_context": {
      const job = requireJob(store, args.jobId, null);
      const { analysis } = await getAnalysisForStoreJob(store, job);
      return {
        ...buildToolRoleContext(store, job),
        analysis,
      };
    }
    case "compare_role_to_cv": {
      const job = requireJob(store, args.jobId, null);
      const { analysis } = await getAnalysisForStoreJob(store, job);
      return { jobId: job.id, analysis };
    }
    case "generate_cv_suggestions": {
      const job = requireJob(store, args.jobId, null);
      const relatedVersion = getRelatedVersionFromStore(store, job);
      const suggestions = await getCvSuggestions({
        job,
        mode: args.mode === "allow_adjacency" ? "allow_adjacency" : "grounded_only",
        relatedVersion,
      });
      return { jobId: job.id, suggestions };
    }
    case "apply_grounded_cv_updates": {
      const job = requireJob(store, args.jobId, null);
      const relatedVersion = getRelatedVersionFromStore(store, job);
      return applySuggestionPatches({
        currentDraftSections: Array.isArray(args.currentDraftSections) ? args.currentDraftSections : [],
        job,
        mode: args.mode === "allow_adjacency" ? "allow_adjacency" : "grounded_only",
        relatedVersion,
        suggestionIds: Array.isArray(args.suggestionIds) ? args.suggestionIds : [],
      });
    }
    case "save_cv_version": {
      const { job, version } = saveCvVersionToStore(store, {
        acceptedChanges: Array.isArray(args.acceptedChanges) ? args.acceptedChanges : [],
        jobId: args.jobId,
        keywords: Array.isArray(args.keywords) ? args.keywords : [],
        name: args.name,
        note: typeof args.note === "string" ? args.note : "Saved from ApplyFlow.",
        sections: typeof args.sections === "object" ? args.sections : null,
      });
      return { job, version, workspace: sanitizeWorkspace(store) };
    }
    case "mark_cv_ready": {
      const { job, version } = markJobReadyInStore(store, {
        acceptedChanges: Array.isArray(args.acceptedChanges) ? args.acceptedChanges : [],
        jobId: args.jobId,
        keywords: Array.isArray(args.keywords) ? args.keywords : [],
        sections: typeof args.sections === "object" ? args.sections : null,
        versionName: args.versionName,
      });
      return { job, version, workspace: sanitizeWorkspace(store) };
    }
    case "record_job_application": {
      const result = recordJobApplicationInStore(store, {
        jobId: args.jobId,
        sourceUrl: args.sourceUrl,
      });
      return { ...result, workspace: sanitizeWorkspace(store) };
    }
    case "list_applications": {
      const limit = Math.max(1, Math.min(20, Number(args.limit ?? 10)));
      const status = typeof args.status === "string" ? args.status : null;
      return {
        applications: store.workspace.applications
          .filter((item) => (status ? item.status === status : true))
          .slice(0, limit),
      };
    }
    case "update_application_status": {
      const updated = updateApplicationStatusInStore(store, args.applicationId, {
        followUpDate: args.followUpDate ?? null,
        lastInteraction: args.lastInteraction ?? null,
        nextAction: args.nextAction,
        notes: args.notes ?? "",
        packageSummary: args.packageSummary,
        status: args.status,
      });
      return { application: updated, workspace: sanitizeWorkspace(store) };
    }
    default: {
      const error = new Error(`Unknown tool: ${name}`);
      error.statusCode = 404;
      throw error;
    }
  }
}

app.get("/api/chatgpt/tools", (_request, response) => {
  response.json({
    version: "1",
    tools: CHATGPT_TOOL_DEFINITIONS,
  });
});

app.get("/.well-known/applyflow-tools.json", (_request, response) => {
  response.json({
    name: "ApplyFlow Backend Tool Surface",
    tools: CHATGPT_TOOL_DEFINITIONS,
  });
});

app.post("/api/chatgpt/tools/:name", async (request, response, next) => {
  try {
    const store = await readStore();
    const result = await invokeChatgptTool(store, request.params.name, request.body ?? {});
    if (["save_cv_version", "mark_cv_ready", "record_job_application", "update_application_status"].includes(request.params.name)) {
      await writeStore(store);
    }
    response.json({
      ok: true,
      result,
      tool: request.params.name,
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(error.statusCode ?? 500).json({
    error: error.message ?? "Unexpected server error.",
  });
});

app.listen(SERVER_PORT, async () => {
  await ensureStore();
  console.log(`ApplyFlow Gmail API listening on http://127.0.0.1:${SERVER_PORT}`);
});
