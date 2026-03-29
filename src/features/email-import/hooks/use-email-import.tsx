/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { jobs as baseJobs } from "@/data/mockData";
import * as emailImportApi from "@/features/email-import/api";
import type {
  EmailSyncAccount,
  GmailSyncSummary,
  ImportedEmail,
} from "@/features/email-import/types";
import type { Job } from "@/types";

type EmailImportContextValue = {
  account: EmailSyncAccount | null;
  importedEmails: ImportedEmail[];
  importedJobs: Job[];
  allJobs: Job[];
  requiresConfiguration: boolean;
  lastSyncSummary: GmailSyncSummary;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  connectGmail: () => Promise<void>;
  syncGmail: () => Promise<void>;
  reparseEmail: (id: string) => Promise<void>;
  createJobFromEmail: (id: string) => Promise<void>;
  ignoreEmail: (id: string) => Promise<void>;
  markJobReviewed: (id: string) => Promise<void>;
  getImportedEmailForJob: (job: Job) => ImportedEmail | null;
};

const defaultSyncSummary: GmailSyncSummary = {
  syncedCount: 0,
  createdJobCount: 0,
  needsReviewCount: 0,
  skippedCount: 0,
  lastSyncedAt: null,
};

const EmailImportContext = createContext<EmailImportContextValue | null>(null);

export function EmailImportProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<EmailSyncAccount | null>(null);
  const [importedEmails, setImportedEmails] = useState<ImportedEmail[]>([]);
  const [importedJobs, setImportedJobs] = useState<Job[]>([]);
  const [requiresConfiguration, setRequiresConfiguration] = useState(false);
  const [lastSyncSummary, setLastSyncSummary] = useState<GmailSyncSummary>(defaultSyncSummary);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setError(null);
      const [accountResponse, emailResponse, jobsResponse] = await Promise.all([
        emailImportApi.getGmailAccount(),
        emailImportApi.getImportedEmails(),
        emailImportApi.getImportedJobs(),
      ]);

      setAccount(accountResponse.account);
      setRequiresConfiguration(accountResponse.requiresConfiguration);
      setLastSyncSummary(accountResponse.lastSyncSummary ?? defaultSyncSummary);
      setImportedEmails(emailResponse.importedEmails);
      setImportedJobs(jobsResponse.jobs);
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "Unable to load Gmail import state.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const gmailStatus = params.get("gmail");

    if (gmailStatus === "connected" || gmailStatus === "error") {
      void refresh();
      params.delete("gmail");
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }
  }, [refresh]);

  const handleConnect = useCallback(async () => {
    try {
      setError(null);
      const response = await emailImportApi.connectGmail();
      window.location.assign(response.authUrl);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to start Gmail connection.");
    }
  }, []);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      setError(null);
      const response = await emailImportApi.syncGmail();
      setLastSyncSummary(response.summary);
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Gmail sync failed.");
    } finally {
      setSyncing(false);
    }
  }, [refresh]);

  const handleReparse = useCallback(
    async (id: string) => {
      try {
        setError(null);
        await emailImportApi.reparseImportedEmail(id);
        await refresh();
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "Unable to re-parse email.");
      }
    },
    [refresh],
  );

  const handleCreateJob = useCallback(
    async (id: string) => {
      try {
        setError(null);
        await emailImportApi.createJobFromImportedEmail(id);
        await refresh();
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "Unable to create job from email.");
      }
    },
    [refresh],
  );

  const handleIgnore = useCallback(
    async (id: string) => {
      try {
        setError(null);
        await emailImportApi.ignoreImportedEmail(id);
        await refresh();
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "Unable to ignore imported email.");
      }
    },
    [refresh],
  );

  const handleMarkReviewed = useCallback(
    async (id: string) => {
      try {
        setError(null);
        await emailImportApi.markJobReviewed(id);
        await refresh();
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "Unable to mark job reviewed.");
      }
    },
    [refresh],
  );

  const allJobs = useMemo(
    () => [
      ...importedJobs,
      ...baseJobs.filter((job) => !importedJobs.some((item) => item.id === job.id)),
    ],
    [importedJobs],
  );

  const getImportedEmailForJob = useCallback(
    (job: Job) => {
      const importedEmailId = job.importMetadata?.importedEmailId;
      if (!importedEmailId) return null;
      return importedEmails.find((email) => email.id === importedEmailId) ?? null;
    },
    [importedEmails],
  );

  const value = useMemo<EmailImportContextValue>(
    () => ({
      account,
      importedEmails,
      importedJobs,
      allJobs,
      requiresConfiguration,
      lastSyncSummary,
      loading,
      syncing,
      error,
      refresh,
      connectGmail: handleConnect,
      syncGmail: handleSync,
      reparseEmail: handleReparse,
      createJobFromEmail: handleCreateJob,
      ignoreEmail: handleIgnore,
      markJobReviewed: handleMarkReviewed,
      getImportedEmailForJob,
    }),
    [
      account,
      importedEmails,
      importedJobs,
      allJobs,
      requiresConfiguration,
      lastSyncSummary,
      loading,
      syncing,
      error,
      refresh,
      handleConnect,
      handleSync,
      handleReparse,
      handleCreateJob,
      handleIgnore,
      handleMarkReviewed,
      getImportedEmailForJob,
    ],
  );

  return (
    <EmailImportContext.Provider value={value}>
      {children}
    </EmailImportContext.Provider>
  );
}

export function useEmailImport() {
  const context = useContext(EmailImportContext);

  if (!context) {
    throw new Error("useEmailImport must be used within EmailImportProvider.");
  }

  return context;
}
