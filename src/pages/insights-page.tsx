import { applicationsPerWeek, roleCategories, sourceQuality } from "@/data/mockData";

const maxApplications = Math.max(...applicationsPerWeek.map((item) => item.applications));

export function InsightsPage() {
  return (
    <div className="page-grid">
      <section className="page-main">
        <div className="page-strip">
          <div className="page-strip-hero">
            <div className="section-label">Signal Layer</div>
            <h1 className="page-title">Keep future job decisions grounded in recent patterns.</h1>
            <p className="text-sm leading-7 text-ink-600 md:text-[15px] md:leading-8">
              This page should sharpen sourcing and prioritization, not become a separate analytics product.
            </p>
          </div>
        </div>

        <section className="support-card">
          <div className="section-label">Application Activity</div>
          <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_280px]">
            <div className="rounded-[22px] border border-ink-200/80 bg-white px-5 py-5">
              <div className="grid h-[240px] grid-cols-7 items-end gap-4">
                {applicationsPerWeek.map((item) => {
                  const height = Math.max((item.applications / maxApplications) * 180, 24);
                  return (
                    <div className="flex flex-col items-center gap-3" key={item.week}>
                      <div className="w-full rounded-t-[8px] bg-accent-800/15" style={{ height }} />
                      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">
                        {item.week}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4">
              <MicroInsight
                label="Source recommendation"
                title="Referrals remain the highest-yield channel."
                value="Keep referral-heavy roles at the front of the review queue."
              />
              <MicroInsight
                label="Conversion signal"
                title="Interview momentum is still strongest where role context is richer."
                value="Thin imports still reduce confidence, even when the raw match score looks high."
              />
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <div className="support-card">
            <div className="section-label">Source Effectiveness</div>
            <div className="mt-5 space-y-4">
              {sourceQuality.map((item) => (
                <div className="rounded-[20px] bg-ink-50/82 px-4 py-4" key={item.source}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-medium text-ink-950">{item.source}</div>
                    <div className="text-sm font-semibold text-accent-800">{item.value}%</div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white">
                    <div className="h-2 rounded-full bg-accent-800" style={{ width: `${item.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="support-card">
            <div className="section-label">Role Category Trends</div>
            <div className="mt-5 grid gap-4">
              {roleCategories.map((item) => (
                <div className="rounded-[20px] bg-ink-50/82 px-4 py-4" key={item.category}>
                  <div className="text-sm font-semibold text-ink-950">{item.category}</div>
                  <div className="mt-2 text-sm leading-6 text-ink-700">
                    {Math.round(item.value)} tracked roles currently sit in this lane.
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </section>

      <aside className="page-rail">
        <div className="support-card">
          <div className="section-label">Trend Summary</div>
          <div className="mt-5 space-y-4">
            <MicroInsight
              label="Best fit"
              title="Integration- and platform-heavy roles still dominate the strongest matches."
              value="Keep screening for architectural transformation, platform modernization, and governance language."
            />
            <MicroInsight
              label="Risk signal"
              title="Thin source context still weakens confidence."
              value="Use the Inbox review gate before opening full materials work."
            />
          </div>
        </div>
      </aside>
    </div>
  );
}

function MicroInsight({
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
      <div className="mt-2 text-sm font-semibold leading-6 text-ink-950">{title}</div>
      <div className="mt-2 text-sm leading-6 text-ink-700">{value}</div>
    </div>
  );
}
