import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Application, ApplicationStatus } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/badges";
import { useWorkspace } from "@/features/workspace/use-workspace";
import { formatDate, formatShortDate } from "@/lib/format";

const RENDER_TIME = Date.now();

export function ApplicationsPage() {
  const { applications, updateApplication } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedApplication =
    applications.find((application) => application.id === selectedId) ?? null;

  const sortedApplications = useMemo(
    () =>
      [...applications].sort((left, right) => {
        const leftFollowUp = left.followUpDate ? new Date(left.followUpDate).getTime() : Number.MAX_SAFE_INTEGER;
        const rightFollowUp = right.followUpDate ? new Date(right.followUpDate).getTime() : Number.MAX_SAFE_INTEGER;
        return leftFollowUp - rightFollowUp;
      }),
    [applications],
  );

  const followUpsDue = sortedApplications.filter(
    (item) => item.followUpDate && new Date(item.followUpDate).getTime() <= RENDER_TIME,
  );
  const interviewsUpcoming = sortedApplications.filter((item) => item.status === "interview");
  const staleApplications = sortedApplications.filter((item) => {
    const lastInteraction = item.lastInteraction ? new Date(item.lastInteraction).getTime() : 0;
    return item.status === "applied" && lastInteraction < RENDER_TIME - 1000 * 60 * 60 * 24 * 6;
  });
  const nextPriority = followUpsDue[0] ?? interviewsUpcoming[0] ?? sortedApplications[0] ?? null;

  const saveSelectedApplication = (input: {
    followUpDate: string | null;
    lastInteraction: string | null;
    nextAction: string;
    notes: string;
    packageSummary: string;
    status: ApplicationStatus;
  }) => {
    if (!selectedApplication) return;
    void updateApplication(selectedApplication.id, input);
  };

  return (
    <>
      <div className="page-grid">
        <section className="page-main">
          <div className="page-strip">
            <div className="page-strip-hero">
              <div className="section-label">Post-apply Execution Board</div>
              <h1 className="page-title">Track momentum, follow-up, and stuck roles.</h1>
              <p className="text-sm leading-7 text-ink-600 md:text-[15px] md:leading-8">
                The board exists to move live applications forward, not to archive them.
              </p>
            </div>
            <div className="context-strip lg:max-w-[360px]">
              <div className="section-label">Next priority</div>
              <div className="mt-3 text-sm leading-6 text-ink-700">
                {nextPriority
                  ? `${nextPriority.company} / ${nextPriority.jobTitle} / ${nextPriority.nextAction}`
                  : "No tracked applications yet."}
              </div>
            </div>
          </div>

          <section className="support-card">
            <div className="section-label">Execution Strip</div>
            <div className="mt-5 grid gap-4 md:grid-cols-4">
              <ExecutionMetric label="Follow-ups due" value={`${followUpsDue.length}`} />
              <ExecutionMetric label="Interviews upcoming" value={`${interviewsUpcoming.length}`} />
              <ExecutionMetric label="Stale applications" value={`${staleApplications.length}`} />
              <ExecutionMetric label="Next priority" value={nextPriority ? nextPriority.company : "None"} />
            </div>
          </section>

          <section className="support-card">
            <div className="section-label">Main Applications Board</div>
            <div className="mt-5 space-y-4">
              {sortedApplications.map((application) => (
                <ApplicationRow application={application} key={application.id} onSelect={setSelectedId} />
              ))}
            </div>
          </section>
        </section>

        <aside className="page-rail">
          <div className="support-card">
            <div className="section-label">Execution Focus</div>
            <div className="mt-5 space-y-4">
              {followUpsDue.slice(0, 3).map((item) => (
                <FocusCard
                  key={item.id}
                  label="Follow-up recommended"
                  title={`${item.company} / ${item.jobTitle}`}
                  value={item.nextAction}
                />
              ))}
              {followUpsDue.length === 0 ? (
                <FocusCard
                  label="No urgent follow-up"
                  title="Execution is stable"
                  value="Use this board to update notes, package state, and the next manual step."
                />
              ) : null}
            </div>
          </div>

          <div className="support-card">
            <div className="section-label">Status Mix</div>
            <div className="mt-5 grid gap-4">
              <ExecutionMetric label="To apply" value={`${applications.filter((item) => item.status === "to_apply").length}`} />
              <ExecutionMetric label="Applied" value={`${applications.filter((item) => item.status === "applied").length}`} />
              <ExecutionMetric label="Interview" value={`${applications.filter((item) => item.status === "interview").length}`} />
              <ExecutionMetric label="Offer" value={`${applications.filter((item) => item.status === "offer").length}`} />
            </div>
          </div>
        </aside>
      </div>

      <Dialog
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        open={Boolean(selectedApplication)}
      >
        {selectedApplication ? (
          <ApplicationEditor application={selectedApplication} onSave={saveSelectedApplication} />
        ) : null}
      </Dialog>
    </>
  );
}

function ApplicationRow({
  application,
  onSelect,
}: {
  application: Application;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="rounded-[24px] border border-ink-200/80 bg-white px-5 py-5 shadow-[0_12px_26px_rgba(45,51,57,0.05)]">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_140px_170px_190px_170px] xl:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={application.status} />
            <span className="text-xs uppercase tracking-[0.16em] text-ink-500">{application.source}</span>
          </div>
          <div className="mt-3 text-[22px] font-semibold tracking-[-0.04em] text-ink-950">
            {application.jobTitle}
          </div>
          <div className="mt-1 text-sm text-ink-600">{application.company}</div>
          <div className="mt-4 text-sm leading-6 text-ink-700">{application.nextAction}</div>
        </div>

        <CellBlock label="Linked materials" value={application.resumeVersionName} />
        <CellBlock
          label="Last interaction"
          value={application.lastInteraction ? formatShortDate(application.lastInteraction) : "Not logged"}
        />
        <CellBlock
          label="Next follow-up"
          value={application.followUpDate ? formatShortDate(application.followUpDate) : "Not scheduled"}
        />

        <div className="grid gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to={`/jobs/${application.jobId}`}>View Job</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to={`/cv-studio?job=${application.jobId}&tab=working-draft`}>View CV Version</Link>
          </Button>
          <Button onClick={() => onSelect(application.id)} size="sm" variant="secondary">
            Update Status
          </Button>
        </div>
      </div>
    </div>
  );
}

function ExecutionMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] bg-ink-50/82 px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-2 font-display text-[28px] font-semibold tracking-[-0.05em] text-ink-950">{value}</div>
    </div>
  );
}

function FocusCard({
  label,
  title,
  value,
}: {
  label: string;
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-[20px] bg-ink-50/82 px-4 py-4">
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm font-semibold text-ink-950">{title}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function CellBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="section-label">{label}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}

function ApplicationEditor({
  application,
  onSave,
}: {
  application: Application;
  onSave: (input: {
    followUpDate: string | null;
    lastInteraction: string | null;
    nextAction: string;
    notes: string;
    packageSummary: string;
    status: ApplicationStatus;
  }) => void;
}) {
  const [status, setStatus] = useState<ApplicationStatus>(application.status);
  const [notes, setNotes] = useState(application.notes);
  const [nextAction, setNextAction] = useState(application.nextAction);
  const [packageSummary, setPackageSummary] = useState(application.packageSummary);
  const [followUpDate, setFollowUpDate] = useState(toDateInput(application.followUpDate));
  const [lastInteraction, setLastInteraction] = useState(toDateInput(application.lastInteraction));

  return (
    <DialogContent className="p-7" side="right">
      <DialogHeader>
        <div className="section-label">Update Application</div>
        <DialogTitle>{application.jobTitle}</DialogTitle>
        <DialogDescription>
          {application.company} / Applied {formatDate(application.dateApplied)}
        </DialogDescription>
      </DialogHeader>

      <div className="mt-6 space-y-5">
        <div className="surface-subtle p-4">
          <div className="section-label">Resume Version</div>
          <div className="mt-2 text-sm text-ink-800">{application.resumeVersionName}</div>
        </div>

        <div>
          <label className="section-label">Status</label>
          <select
            className="mt-3 h-11 w-full rounded-md border border-ink-400/15 bg-white px-4 text-sm text-ink-800 outline-none"
            onChange={(event) => setStatus(event.target.value as ApplicationStatus)}
            value={status}
          >
            <option value="to_apply">To Apply</option>
            <option value="applied">Applied</option>
            <option value="interview">Interview</option>
            <option value="rejected">Rejected</option>
            <option value="offer">Offer</option>
          </select>
        </div>

        <div>
          <label className="section-label">Next Action</label>
          <input
            className="mt-3 h-11 w-full rounded-md border border-ink-400/15 bg-white px-4 text-sm text-ink-800 outline-none"
            onChange={(event) => setNextAction(event.target.value)}
            value={nextAction}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="section-label">Follow-up Date</label>
            <input
              className="mt-3 h-11 w-full rounded-md border border-ink-400/15 bg-white px-4 text-sm text-ink-800 outline-none"
              onChange={(event) => setFollowUpDate(event.target.value)}
              type="date"
              value={followUpDate}
            />
          </div>
          <div>
            <label className="section-label">Last Interaction</label>
            <input
              className="mt-3 h-11 w-full rounded-md border border-ink-400/15 bg-white px-4 text-sm text-ink-800 outline-none"
              onChange={(event) => setLastInteraction(event.target.value)}
              type="date"
              value={lastInteraction}
            />
          </div>
        </div>

        <div>
          <label className="section-label">Package Summary</label>
          <textarea
            className="mt-3 min-h-[96px] w-full rounded-lg border border-ink-400/15 bg-white px-4 py-4 text-sm leading-7 text-ink-800 outline-none"
            onChange={(event) => setPackageSummary(event.target.value)}
            value={packageSummary}
          />
        </div>

        <div>
          <label className="section-label">Notes</label>
          <textarea
            className="mt-3 min-h-[180px] w-full rounded-lg border border-ink-400/15 bg-white px-4 py-4 text-sm leading-7 text-ink-800 outline-none"
            onChange={(event) => setNotes(event.target.value)}
            value={notes}
          />
        </div>

        <Button
          onClick={() =>
            onSave({
              followUpDate: fromDateInput(followUpDate),
              lastInteraction: fromDateInput(lastInteraction),
              nextAction,
              notes,
              packageSummary,
              status,
            })
          }
          variant="secondary"
        >
          Save Changes
        </Button>
      </div>
    </DialogContent>
  );
}

function toDateInput(value: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function fromDateInput(value: string) {
  return value ? new Date(`${value}T09:00:00.000Z`).toISOString() : null;
}
