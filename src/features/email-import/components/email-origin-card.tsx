import { ExternalLink, Mail } from "lucide-react";
import { ImportConfidenceBadge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import type { ImportedEmail } from "@/features/email-import/types";
import type { ImportConfidence } from "@/types";
import { getImportConfidenceNarrative } from "@/features/email-import/workflow";
import { formatDateTime } from "@/lib/format";

export function EmailOriginCard({
  confidence,
  email,
  title = "Email Context",
}: {
  confidence?: ImportConfidence;
  email: ImportedEmail;
  title?: string;
}) {
  const resolvedConfidence = confidence ?? email.importConfidence;
  return (
    <section className="surface-subtle p-5">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-accent-800" />
        <div className="section-label">{title}</div>
      </div>

      <div className="mt-4 space-y-3 text-sm text-ink-700">
        <DetailLine label="Sender" value={email.sender} />
        <DetailLine label="Subject" value={email.subject} />
        <DetailLine label="Received" value={formatDateTime(email.receivedAt)} />
        <DetailLine label="Import Status" value={email.parseStatus.replaceAll("_", " ")} />
        <div className="rounded-md bg-white px-3 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
            Workflow Confidence
          </div>
          <div className="mt-2">
            <ImportConfidenceBadge confidence={resolvedConfidence} />
          </div>
          <div className="mt-2 text-sm leading-6 text-ink-700">
            {getImportConfidenceNarrative(resolvedConfidence)}
          </div>
        </div>
        <DetailLine label="Role Brief" value={email.roleBrief} />
      </div>

      <Button asChild className="mt-5" size="sm" variant="outline">
        <a href={email.mailboxUrl} rel="noreferrer" target="_blank">
          Open Email Context
          <ExternalLink className="h-4 w-4" />
        </a>
      </Button>
    </section>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white px-3 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">
        {label}
      </div>
      <div className="mt-1 leading-6 text-ink-900">{value}</div>
    </div>
  );
}
