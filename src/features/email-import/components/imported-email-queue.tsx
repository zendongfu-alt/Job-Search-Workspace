import { ExternalLink, MailPlus, RefreshCw, X } from "lucide-react";
import { ImportConfidenceBadge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import type { ImportedEmail } from "@/features/email-import/types";
import { getImportConfidenceNarrative } from "@/features/email-import/workflow";
import { formatDateTime } from "@/lib/format";

export function ImportedEmailQueue({
  emails,
  onCreateJob,
  onIgnore,
  onReparse,
}: {
  emails: ImportedEmail[];
  onCreateJob: (id: string) => void;
  onIgnore: (id: string) => void;
  onReparse: (id: string) => void;
}) {
  if (emails.length === 0) {
    return (
      <div className="rounded-md bg-ink-100 px-4 py-4 text-sm text-ink-700">
        No imported Gmail emails need review right now.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {emails.map((email) => (
        <div className="rounded-lg border border-ink-400/15 bg-white px-4 py-4" key={email.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-[18px] font-bold tracking-[-0.02em] text-ink-950">
                {email.subject}
              </div>
              <div className="mt-1 text-sm text-ink-700">{email.sender}</div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <ImportConfidenceBadge confidence={email.importConfidence} />
              <div className="rounded-sm bg-ink-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-700">
                {email.parseStatus.replaceAll("_", " ")}
              </div>
            </div>
          </div>

          <div className="mt-3 text-sm leading-6 text-ink-700">
            {email.roleBrief}
          </div>
          <div className="mt-3 rounded-md bg-ink-50/80 px-3 py-3 text-sm leading-6 text-ink-700">
            {getImportConfidenceNarrative(email.importConfidence)}
          </div>

          <div className="mt-3 text-xs uppercase tracking-[0.14em] text-ink-500">
            Received {formatDateTime(email.receivedAt)}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => onReparse(email.id)} size="sm" variant="outline">
              <RefreshCw className="h-4 w-4" />
              Re-parse
            </Button>
            <Button
              disabled={
                !email.candidateJobPreview?.company ||
                email.extractedJobIds.length > 0 ||
                email.importConfidence === "needs_review"
              }
              onClick={() => onCreateJob(email.id)}
              size="sm"
              variant="secondary"
            >
              <MailPlus className="h-4 w-4" />
              {email.extractedJobIds.length > 0
                ? "Job Created"
                : email.importConfidence === "needs_review"
                  ? "Review First"
                  : "Create Job"}
            </Button>
            <Button asChild size="sm" variant="ghost">
              <a href={email.mailboxUrl} rel="noreferrer" target="_blank">
                <ExternalLink className="h-4 w-4" />
                Open Email
              </a>
            </Button>
            <Button onClick={() => onIgnore(email.id)} size="sm" variant="ghost">
              <X className="h-4 w-4" />
              Ignore
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
