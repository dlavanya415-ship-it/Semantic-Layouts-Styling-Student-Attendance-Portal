import {AttendanceConfig, TimingSnapshot} from '../types/attendance';

interface PerformancePanelProps {
  config: AttendanceConfig;
  timings: TimingSnapshot;
  datasetCount: number;
  filteredCount: number;
}

interface BudgetRow {
  label: string;
  measuredMs: number;
  budgetMs: number;
  source: string;
  note: string;
}

export function PerformancePanel({
  config,
  timings,
  datasetCount,
  filteredCount,
}: PerformancePanelProps) {
  const rows: BudgetRow[] = [
    {
      label: 'Seed & schema validation',
      measuredMs: timings.seedMs,
      budgetMs: config.performanceBudgetsMs.seed,
      source: config.configSource.seedBudgetMs === 'env' ? '.env.production' : 'attendance.config.json',
      note: `${datasetCount.toLocaleString()} records validated (${timings.seedRejectedCount} rejected)`,
    },
    {
      label: 'Input validation',
      measuredMs: timings.validateMs,
      budgetMs: config.performanceBudgetsMs.paginate,
      source: 'attendance.config.json',
      note: `Query capped at ${config.maxQueryLength} chars with control-char stripping`,
    },
    {
      label: 'Filter, sort & KPI aggregation',
      measuredMs: timings.filterMs,
      budgetMs: config.performanceBudgetsMs.filter,
      source: config.configSource.filterBudgetMs === 'env' ? '.env.production' : 'attendance.config.json',
      note: `${filteredCount.toLocaleString()} matched rows scanned`,
    },
    {
      label: 'Pagination slice',
      measuredMs: timings.paginateMs,
      budgetMs: config.performanceBudgetsMs.paginate,
      source: 'attendance.config.json',
      note: `Default ${config.defaultPageSize} rows · Max ${config.maxPageSize} rows`,
    },
  ];

  return (
    <section
      id="metrics"
      aria-labelledby="metrics-heading"
      className="space-y-4 scroll-mt-24"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="metrics-heading" className="type-section text-slate-900">
            Measured timings and budgets
          </h2>
          <p className="mt-1 text-sm text-slate-600 prose-measure">
            Live <span className="tabular-mono">performance.now()</span> measurements from the current browser session compared against budgets loaded from <span className="tabular-mono">.env.production</span> and <span className="tabular-mono">config/attendance.config.json</span>.
          </p>
        </div>
      </div>

      <div className="metrics-grid">
        {rows.map((row) => {
          const withinBudget = row.measuredMs <= row.budgetMs;
          const pct = Math.min(100, Math.max(2, (row.measuredMs / row.budgetMs) * 100));
          return (
            <article key={row.label} className="surface-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{row.label}</h3>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="type-kpi text-slate-900">
                    {row.measuredMs.toFixed(1)}
                  </span>
                  <span className="tabular-mono text-xs text-slate-500">
                    ms / {row.budgetMs} ms budget
                  </span>
                </div>
                <div
                  className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-label={`${row.label} budget utilization`}
                  aria-valuemin={0}
                  aria-valuemax={row.budgetMs}
                  aria-valuenow={Math.round(Math.min(row.measuredMs, row.budgetMs))}
                >
                  <div
                    className={`h-full rounded-full ${
                      withinBudget ? 'bg-blue-700' : 'bg-red-700'
                    }`}
                    style={{width: `${pct}%`}}
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                <span className={withinBudget ? 'font-semibold text-green-800' : 'font-semibold text-red-800'}>
                  {withinBudget ? 'Within budget' : 'Over budget'}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="tabular-mono text-slate-500">{row.source}</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">{row.note}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
