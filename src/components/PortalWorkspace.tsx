import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  AttendanceConfig,
  AttendanceRecord,
  AttendanceStatus,
  CohortSummary,
  KpiMetrics,
  PageResult,
  SortField,
  TimingSnapshot,
  ValidationIssue,
} from '../types/attendance';
import {AttendanceTable} from './AttendanceTable';
import {PerformancePanel} from './PerformancePanel';

interface PortalWorkspaceProps {
  config: AttendanceConfig;
  rawQuery: string;
  onRawQueryChange: (value: string) => void;
  statusFilter: AttendanceStatus | 'All';
  onStatusFilterChange: (value: AttendanceStatus | 'All') => void;
  departmentFilter: string;
  onDepartmentFilterChange: (value: string) => void;
  dateFrom: string;
  onDateFromChange: (value: string) => void;
  dateTo: string;
  onDateToChange: (value: string) => void;
  sort: SortField;
  onSortChange: (value: SortField) => void;
  pageSize: number;
  onPageSizeChange: (value: number) => void;
  onPageChange: (nextPage: number) => void;
  onResetFilters: () => void;
  pageResult: PageResult;
  kpis: KpiMetrics;
  issues: ValidationIssue[];
  timings: TimingSnapshot;
  totalSeededCount: number;
  cohortSummaries: CohortSummary[];
  filteredRecords: AttendanceRecord[];
}

const STATUS_OPTIONS: Array<AttendanceStatus | 'All'> = [
  'All',
  AttendanceStatus.Present,
  AttendanceStatus.Late,
  AttendanceStatus.Absent,
  AttendanceStatus.Excused,
];

function getRateLabel(rate: number, healthyRate: number, warningRate: number): {
  label: string;
  className: string;
} {
  if (rate >= healthyRate) {
    return {label: 'Healthy', className: 'text-green-800 font-semibold'};
  }
  if (rate >= warningRate) {
    return {label: 'Watch', className: 'text-amber-800 font-semibold'};
  }
  return {label: 'Intervention', className: 'text-red-800 font-semibold'};
}

export function PortalWorkspace({
  config,
  rawQuery,
  onRawQueryChange,
  statusFilter,
  onStatusFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  sort,
  onSortChange,
  pageSize,
  onPageSizeChange,
  onPageChange,
  onResetFilters,
  pageResult,
  kpis,
  issues,
  timings,
  totalSeededCount,
  cohortSummaries,
  filteredRecords,
}: PortalWorkspaceProps) {
  const hasActiveFilters =
    rawQuery.trim() !== '' ||
    statusFilter !== 'All' ||
    departmentFilter !== 'All' ||
    dateFrom !== '' ||
    dateTo !== '';

  const pageSizeChoices = [10, 25, 50, 100].filter((n) => n <= config.maxPageSize);
  if (!pageSizeChoices.includes(config.defaultPageSize)) {
    pageSizeChoices.push(config.defaultPageSize);
    pageSizeChoices.sort((a, b) => a - b);
  }
  if (!pageSizeChoices.includes(config.maxPageSize)) {
    pageSizeChoices.push(config.maxPageSize);
  }

  return (
    <div className="container-frame space-y-14 py-10 md:py-14">
      {/* KPI Summary Grid (CSS Grid) */}
      <section aria-labelledby="kpi-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="kpi-heading" className="type-section text-slate-900">
            Attendance summary
          </h2>
          <p className="tabular-mono text-xs text-slate-500">
            {kpis.totalRecords.toLocaleString()} matching of {totalSeededCount.toLocaleString()} seeded records
          </p>
        </div>

        <div className="kpi-grid">
          <article className="surface-card p-5">
            <p className="text-sm font-medium text-slate-600">Attendance rate</p>
            <p className="type-kpi mt-2 text-slate-900">
              {kpis.totalRecords === 0 ? '—' : `${kpis.attendanceRate.toFixed(1)}%`}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Present &amp; late over counted sessions
            </p>
          </article>

          <article className="surface-card p-5">
            <p className="text-sm font-medium text-slate-600">Present</p>
            <p className="type-kpi mt-2 text-slate-900">
              {kpis.presentCount.toLocaleString()}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {kpis.totalRecords > 0
                ? `${((kpis.presentCount / kpis.totalRecords) * 100).toFixed(1)}% of matched rows`
                : 'No records in current view'}
            </p>
          </article>

          <article className="surface-card p-5">
            <p className="text-sm font-medium text-slate-600">Late arrivals</p>
            <p className="type-kpi mt-2 text-slate-900">
              {kpis.lateCount.toLocaleString()}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {kpis.lateCount > 0
                ? `Mean delay ${kpis.avgMinutesLate.toFixed(1)} min`
                : 'No late arrivals recorded'}
            </p>
          </article>

          <article className="surface-card p-5">
            <p className="text-sm font-medium text-slate-600">Absent &amp; excused</p>
            <p className="type-kpi mt-2 text-slate-900">
              {(kpis.absentCount + kpis.excusedCount).toLocaleString()}
            </p>
            <p className="mt-2 text-xs text-slate-500 tabular-mono">
              {kpis.absentCount.toLocaleString()} absent · {kpis.excusedCount.toLocaleString()} excused
            </p>
          </article>
        </div>
      </section>

      {/* Main Portal Grid: <aside> + Records Explorer */}
      <div id="records" className="portal-shell-grid scroll-mt-24">
        <aside
          aria-label="Department filters and portal reference"
          className="space-y-6"
        >
          <div className="surface-card p-5">
            <h2 className="text-sm font-semibold text-slate-900">Departments</h2>
            <p className="mt-1 text-xs text-slate-500">
              Select a cohort to focus the attendance ledger.
            </p>
            <ul className="mt-4 space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => onDepartmentFilterChange('All')}
                  aria-pressed={departmentFilter === 'All'}
                  className={`btn-transition flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm cursor-pointer ${
                    departmentFilter === 'All'
                      ? 'bg-slate-900 font-medium text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">All departments</span>
                  <span className="tabular-mono text-xs opacity-80">
                    {totalSeededCount.toLocaleString()}
                  </span>
                </button>
              </li>
              {cohortSummaries.map((cohort) => {
                const active = departmentFilter === cohort.department;
                return (
                  <li key={cohort.department}>
                    <button
                      type="button"
                      onClick={() => onDepartmentFilterChange(cohort.department)}
                      aria-pressed={active}
                      className={`btn-transition flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm cursor-pointer ${
                        active
                          ? 'bg-slate-900 font-medium text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate pr-2">{cohort.department}</span>
                      <span className="tabular-mono text-xs opacity-80 shrink-0">
                        {cohort.attendanceRate.toFixed(1)}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Attendance thresholds</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Healthy standing</dt>
                <dd className="tabular-mono font-semibold text-green-800">
                  &ge; {config.attendanceThresholds.healthyRate}%
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Watch band</dt>
                <dd className="tabular-mono font-semibold text-amber-800">
                  {config.attendanceThresholds.warningRate}–{config.attendanceThresholds.healthyRate - 1}%
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Intervention</dt>
                <dd className="tabular-mono font-semibold text-red-800">
                  &lt; {config.attendanceThresholds.warningRate}%
                </dd>
              </div>
            </dl>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Active configuration</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Dataset size</dt>
                <dd className="tabular-mono text-slate-900">
                  {config.datasetSize.toLocaleString()}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Page size cap</dt>
                <dd className="tabular-mono text-slate-900">
                  {config.defaultPageSize} / {config.maxPageSize} max
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Query limit</dt>
                <dd className="tabular-mono text-slate-900">
                  {config.maxQueryLength} chars
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">Filter budget</dt>
                <dd className="tabular-mono text-slate-900">
                  {config.performanceBudgetsMs.filter} ms
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        <section aria-labelledby="records-heading" className="surface-card overflow-hidden">
          {/* Toolbar header (Flexbox) */}
          <div className="border-b border-slate-200 p-5 space-y-4">
            <div className="toolbar-flex">
              <div>
                <h2 id="records-heading" className="type-card text-slate-900">
                  Attendance records
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Search by student name, ID, course code, instructor, or note across{' '}
                  <span className="tabular-mono">{totalSeededCount.toLocaleString()}</span> records.
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="btn-transition inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset filters
                </button>
              )}
            </div>

            <div className="toolbar-flex">
              <div className="relative min-w-[240px] flex-1">
                <label htmlFor="attendance-search" className="block text-xs font-medium text-slate-700">
                  Search records
                </label>
                <div className="relative mt-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="attendance-search"
                    type="search"
                    value={rawQuery}
                    onChange={(e) => onRawQueryChange(e.target.value)}
                    placeholder="Try CS-201, Maya Patel, or transit delay"
                    aria-describedby="search-hint"
                    className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                  {rawQuery && (
                    <button
                      type="button"
                      onClick={() => onRawQueryChange('')}
                      aria-label="Clear search query"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p id="search-hint" className="mt-1 text-xs text-slate-500 tabular-mono">
                  {rawQuery.length}/{config.maxQueryLength} characters
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="date-from" className="block text-xs font-medium text-slate-700">
                    From date
                  </label>
                  <input
                    id="date-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => onDateFromChange(e.target.value)}
                    className="mt-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 tabular-mono focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="date-to" className="block text-xs font-medium text-slate-700">
                    To date
                  </label>
                  <input
                    id="date-to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => onDateToChange(e.target.value)}
                    className="mt-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 tabular-mono focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="sort-select" className="block text-xs font-medium text-slate-700">
                    Sort order
                  </label>
                  <select
                    id="sort-select"
                    value={sort}
                    onChange={(e) => onSortChange(e.target.value as SortField)}
                    className="mt-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    <option value={SortField.DateDesc}>Newest date</option>
                    <option value={SortField.DateAsc}>Oldest date</option>
                    <option value={SortField.NameAsc}>Student name (A–Z)</option>
                    <option value={SortField.IdAsc}>Student ID</option>
                    <option value={SortField.StatusAsc}>Attendance status</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Interactive status filter tabs */}
            <div
              role="group"
              aria-label="Filter by attendance status"
              className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1 w-fit"
            >
              {STATUS_OPTIONS.map((option) => {
                const active = statusFilter === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onStatusFilterChange(option)}
                    className={`btn-transition rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {/* Upfront input validation notices */}
            {issues.length > 0 && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
              >
                <p className="font-semibold">Input validation adjusted your request:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {issues.map((issue, idx) => (
                    <li key={`${issue.code}-${idx}`}>{issue.message}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <AttendanceTable
            records={pageResult.items}
            sort={sort}
            onSortChange={onSortChange}
            totalItems={pageResult.totalItems}
            startIndex={pageResult.startIndex}
            endIndex={pageResult.endIndex}
            onClearFilters={onResetFilters}
          />

          {/* Pagination Bar (Flexbox) */}
          <nav
            aria-label="Attendance records pagination"
            className="pagination-flex border-t border-slate-200 bg-slate-50 px-5 py-3.5"
          >
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="tabular-mono">
                {pageResult.totalItems === 0
                  ? 'Showing 0 records'
                  : `Showing ${(pageResult.startIndex + 1).toLocaleString()}–${pageResult.endIndex.toLocaleString()} of ${pageResult.totalItems.toLocaleString()}`}
              </span>
              <label className="inline-flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 tabular-mono focus:border-blue-700 focus:outline-none"
                >
                  {pageSizeChoices.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPageChange(1)}
                disabled={pageResult.page <= 1}
                aria-label="First page"
                className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onPageChange(pageResult.page - 1)}
                disabled={pageResult.page <= 1}
                aria-label="Previous page"
                className="btn-transition inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>

              <span className="tabular-mono px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                Page {pageResult.page.toLocaleString()} of {pageResult.totalPages.toLocaleString()}
              </span>

              <button
                type="button"
                onClick={() => onPageChange(pageResult.page + 1)}
                disabled={pageResult.page >= pageResult.totalPages}
                aria-label="Next page"
                className="btn-transition inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onPageChange(pageResult.totalPages)}
                disabled={pageResult.page >= pageResult.totalPages}
                aria-label="Last page"
                className="btn-transition inline-flex h-8 w-8 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronsRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </nav>
        </section>
      </div>

      {/* Cohort Summary Articles Grid */}
      <section
        id="cohorts"
        aria-labelledby="cohorts-heading"
        className="space-y-4 scroll-mt-24"
      >
        <div>
          <h2 id="cohorts-heading" className="type-section text-slate-900">
            Department cohorts
          </h2>
          <p className="mt-1 text-sm text-slate-600 prose-measure">
            Attendance reliability grouped across all seeded academic departments. Select any cohort card to filter the ledger above.
          </p>
        </div>

        <div className="cohort-grid">
          {cohortSummaries.map((cohort) => {
            const standing = getRateLabel(
              cohort.attendanceRate,
              config.attendanceThresholds.healthyRate,
              config.attendanceThresholds.warningRate
            );
            const active = departmentFilter === cohort.department;
            return (
              <article
                key={cohort.department}
                className={`surface-card flex flex-col justify-between p-5 ${
                  active ? 'ring-2 ring-blue-700 ring-offset-1' : ''
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="type-card text-slate-900">{cohort.department}</h3>
                    <span className={`text-xs whitespace-nowrap ${standing.className}`}>
                      {standing.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {cohort.topCourseCode}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {cohort.leadInstructor}
                  </p>
                  <p className="type-kpi mt-4 text-slate-900">
                    {cohort.attendanceRate.toFixed(1)}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-mono">
                    {cohort.totalSessions.toLocaleString()} sessions · {cohort.absentCount.toLocaleString()} absent · {cohort.lateCount.toLocaleString()} late
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      onDepartmentFilterChange(active ? 'All' : cohort.department);
                      document.getElementById('records')?.scrollIntoView({behavior: 'smooth'});
                    }}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
                  >
                    {active ? 'Show all departments' : 'Inspect cohort records'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Performance Budgets Section */}
      <PerformancePanel
        config={config}
        timings={timings}
        datasetCount={totalSeededCount}
        filteredCount={filteredRecords.length}
      />
    </div>
  );
}
