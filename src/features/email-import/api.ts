import type {
  EmailSyncAccount,
  GmailSyncSummary,
  ImportedEmail,
} from "@/features/email-import/types";
import type { Job } from "@/types";

const API_BASE =
  typeof window !== "undefined" && window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:8787/api"
    : "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload as T;
}

export function getGmailAccount() {
  return request<{
    account: EmailSyncAccount | null;
    requiresConfiguration: boolean;
    lastSyncSummary: GmailSyncSummary;
  }>("/integrations/gmail/account");
}

export function connectGmail() {
  return request<{ authUrl: string }>("/integrations/gmail/connect", {
    method: "POST",
  });
}

export function syncGmail() {
  return request<{ summary: GmailSyncSummary }>("/integrations/gmail/sync", {
    method: "POST",
  });
}

export function getImportedEmails() {
  return request<{ importedEmails: ImportedEmail[] }>("/imported-emails");
}

export function getImportedJobs() {
  return request<{ jobs: Job[] }>("/jobs?source=gmail");
}

export function reparseImportedEmail(id: string) {
  return request<{ importedEmail: ImportedEmail }>(`/imported-emails/${id}/parse`, {
    method: "POST",
  });
}

export function createJobFromImportedEmail(id: string) {
  return request<{ importedEmail: ImportedEmail; job: Job }>(
    `/imported-emails/${id}/create-job`,
    { method: "POST" },
  );
}

export function ignoreImportedEmail(id: string) {
  return request<{ importedEmail: ImportedEmail }>(`/imported-emails/${id}/ignore`, {
    method: "POST",
  });
}

export function markJobReviewed(id: string) {
  return request<{ job: Job }>(`/jobs/${id}/review`, {
    method: "POST",
  });
}
