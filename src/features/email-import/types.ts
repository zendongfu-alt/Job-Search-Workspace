import type { ImportConfidence, Job, JobSource } from "@/types";

export type EmailSyncAccount = {
  id: string;
  provider: "gmail";
  email: string;
  status: "connected" | "syncing" | "error";
  lastSyncedAt?: string | null;
};

export type ImportedEmailParseStatus =
  | "unparsed"
  | "parsed"
  | "needs_review"
  | "ignored";

export type ImportedEmail = {
  id: string;
  accountId: string;
  gmailMessageId: string;
  gmailThreadId: string;
  sender: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  isUnread: boolean;
  labels: string[];
  parseStatus: ImportedEmailParseStatus;
  extractedJobIds: string[];
  mailboxUrl: string;
  roleBrief: string;
  importConfidence: ImportConfidence;
  candidateJobPreview?: {
    title?: string;
    company?: string;
    location?: string;
    source?: JobSource;
    originalUrl?: string | null;
    roleBrief?: string;
  } | null;
};

export type GmailSyncSummary = {
  syncedCount: number;
  createdJobCount: number;
  needsReviewCount: number;
  skippedCount: number;
  lastSyncedAt: string | null;
};

export type EmailImportState = {
  account: EmailSyncAccount | null;
  importedEmails: ImportedEmail[];
  importedJobs: Job[];
  lastSyncSummary: GmailSyncSummary;
  requiresConfiguration: boolean;
};
