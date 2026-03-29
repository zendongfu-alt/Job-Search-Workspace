import { MailCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EmailSyncAccount, GmailSyncSummary } from "@/features/email-import/types";
import { formatDateTime } from "@/lib/format";

export function GmailSyncCard({
  account,
  error,
  importedCount,
  needsReviewCount,
  onConnect,
  onReview,
  onSync,
  parsedCount,
  requiresConfiguration,
  syncing,
  summary,
}: {
  account: EmailSyncAccount | null;
  error: string | null;
  importedCount: number;
  needsReviewCount: number;
  onConnect: () => void;
  onReview?: () => void;
  onSync: () => void;
  parsedCount: number;
  requiresConfiguration: boolean;
  syncing: boolean;
  summary: GmailSyncSummary;
}) {
  const connected = Boolean(account);

  return (
    <section className="surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="section-label">Gmail Import</div>
          <div className="mt-2 font-display text-[22px] font-bold tracking-[-0.03em] text-ink-950">
            {connected ? account?.email : "Connect Gmail to import leads"}
          </div>
          <div className="mt-2 text-sm text-ink-700">
            {connected
              ? "Read-only Gmail sync for job alerts and recruiter emails."
              : requiresConfiguration
                ? "Google OAuth is not configured yet. Add credentials in .env before connecting."
                : "Manual sync only. Gmail remains read-only."}
          </div>
        </div>
        <div className="rounded-full bg-accent-100 p-3 text-accent-800">
          {connected ? <MailCheck className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <MiniStat label="Imported Today" value={importedCount} />
        <MiniStat label="Parsed Roles" value={parsedCount} />
        <MiniStat label="Needs Review" value={needsReviewCount} />
      </div>

      {account?.lastSyncedAt || summary.lastSyncedAt ? (
        <div className="mt-4 text-xs uppercase tracking-[0.14em] text-ink-500">
          Last sync {formatDateTime(account?.lastSyncedAt ?? summary.lastSyncedAt ?? "")}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-md bg-rose-100 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        {connected ? (
          <Button onClick={onSync} variant="secondary">
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync from Gmail"}
          </Button>
        ) : (
          <Button disabled={requiresConfiguration} onClick={onConnect} variant="secondary">
            Connect Gmail
          </Button>
        )}
        {onReview ? (
          <Button onClick={onReview} variant="outline">
            Review Imported Roles
          </Button>
        ) : null}
      </div>
    </section>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-ink-100 px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-3 font-display text-[28px] font-extrabold tracking-[-0.04em] text-accent-800">
        {value}
      </div>
    </div>
  );
}
