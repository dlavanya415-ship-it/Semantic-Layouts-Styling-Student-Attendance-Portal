/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import {useCallback, useMemo, useState} from 'react';
import {Building2, Download} from 'lucide-react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PortalWorkspace} from './components/PortalWorkspace';
import {ATTENDANCE_CONFIG} from './lib/config';
import {
  buildSafeCsv,
  computeCohortSummaries,
  filterAttendanceRecords,
  paginateRecords,
  seedAttendanceRecords,
} from './lib/dataset';
import {AttendanceStatus, SortField} from './types/attendance';

const HERO_IMAGE_SRC = '/src/assets/images/campus_courtyard_hero_1798031719718.jpg';

function AttendancePortalApp() {
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  // Seed dataset once synchronously on mount (deterministic Mulberry32 PRNG).
  const seedResult = useMemo(
    () =>
      seedAttendanceRecords(
        ATTENDANCE_CONFIG.datasetSize,
        ATTENDANCE_CONFIG.prngSeed,
        ATTENDANCE_CONFIG.departments
      ),
    []
  );

  const cohortSummaries = useMemo(
    () => computeCohortSummaries(seedResult.records, ATTENDANCE_CONFIG.departments),
    [seedResult.records]
  );

  const [rawQuery, setRawQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | 'All'>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState<SortField>(SortField.DateDesc);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(ATTENDANCE_CONFIG.defaultPageSize);
  const [exportNotice, setExportNotice] = useState('');

  const filterResult = useMemo(
    () =>
      filterAttendanceRecords(
        seedResult.records,
        {
          query: rawQuery,
          status: statusFilter,
          department: departmentFilter,
          dateFrom,
          dateTo,
          sort,
          page,
          pageSize,
        },
        ATTENDANCE_CONFIG
      ),
    [
      seedResult.records,
      rawQuery,
      statusFilter,
      departmentFilter,
      dateFrom,
      dateTo,
      sort,
      page,
      pageSize,
    ]
  );

  const pageResult = useMemo(
    () =>
      paginateRecords(
        filterResult.filteredRecords,
        filterResult.sanitized.page,
        filterResult.sanitized.pageSize
      ),
    [filterResult.filteredRecords, filterResult.sanitized.page, filterResult.sanitized.pageSize]
  );

  const handleResetFilters = useCallback(() => {
    setRawQuery('');
    setStatusFilter('All');
    setDepartmentFilter('All');
    setDateFrom('');
    setDateTo('');
    setSort(SortField.DateDesc);
    setPage(1);
    setPageSize(ATTENDANCE_CONFIG.defaultPageSize);
  }, []);

  const handleExportCsv = useCallback(() => {
    const csvContent = buildSafeCsv(filterResult.filteredRecords);
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'alderwood-attendance-export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportNotice(
      `Exported ${filterResult.filteredRecords.length.toLocaleString()} records to CSV.`
    );
    window.setTimeout(() => setExportNotice(''), 4000);
  }, [filterResult.filteredRecords]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Top Bar Contract: exactly 3 zones (Brand wordmark — 4 nav links — 1 primary action) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="container-frame site-header-flex h-16">
          <a
            href="#overview"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {ATTENDANCE_CONFIG.portalName}
          </a>

          <nav aria-label="Primary navigation" className="nav-flex hidden md:flex">
            <a
              href="#overview"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#records"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Records
            </a>
            <a
              href="#cohorts"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Cohorts
            </a>
            <a
              href="#metrics"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Metrics
            </a>
          </nav>

          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-transition inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </header>

      <main id="main-content">
        {/* Semantic Landing Overview Hero */}
        <section
          id="overview"
          aria-labelledby="hero-heading"
          className="border-b border-slate-200 bg-white scroll-mt-20"
        >
          <div className="container-frame py-12 md:py-16">
            <div className="hero-split-grid">
              <div className="flex flex-col justify-center space-y-6">
                <p className="text-sm font-medium text-slate-500">
                  {ATTENDANCE_CONFIG.academicTerm}
                  <span className="mx-2" aria-hidden="true">·</span>
                  {seedResult.records.length.toLocaleString()} verified session entries
                </p>

                <h1 id="hero-heading" className="type-display text-slate-900">
                  Clear attendance oversight across every cohort
                </h1>

                <p className="type-body prose-measure text-slate-600">
                  Review daily attendance logs, spot tardiness patterns, and audit departmental participation across 45,000 deterministically seeded session records—filtered, validated, and paginated directly in your browser.
                </p>

                <div className="hero-actions-flex pt-1">
                  <a
                    href="#records"
                    className="btn-transition inline-flex items-center rounded-md bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Browse attendance ledger
                  </a>
                  <a
                    href="#metrics"
                    className="btn-transition inline-flex items-center rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    View timing budgets
                  </a>
                </div>

                {exportNotice && (
                  <p role="status" aria-live="polite" className="text-xs font-medium text-green-800">
                    {exportNotice}
                  </p>
                )}
              </div>

              <figure className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 min-h-[260px] lg:min-h-[340px]">
                {!heroImageFailed ? (
                  <img
                    src={HERO_IMAGE_SRC}
                    alt="Modern limestone and glass academic courtyard building in morning daylight"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-100 via-slate-200 to-blue-50 p-8 text-center">
                    <Building2 className="h-10 w-10 text-slate-500" aria-hidden="true" />
                    <p className="text-sm font-semibold text-slate-700">
                      Alderwood Academic Courtyard
                    </p>
                    <p className="text-xs text-slate-500">
                      Fall 2026 Student Attendance Registry
                    </p>
                  </div>
                )}
              </figure>
            </div>
          </div>
        </section>

        <PortalWorkspace
          config={ATTENDANCE_CONFIG}
          rawQuery={rawQuery}
          onRawQueryChange={(val) => {
            setRawQuery(val);
            setPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          departmentFilter={departmentFilter}
          onDepartmentFilterChange={(val) => {
            setDepartmentFilter(val);
            setPage(1);
          }}
          dateFrom={dateFrom}
          onDateFromChange={(val) => {
            setDateFrom(val);
            setPage(1);
          }}
          dateTo={dateTo}
          onDateToChange={(val) => {
            setDateTo(val);
            setPage(1);
          }}
          sort={sort}
          onSortChange={(val) => {
            setSort(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={(val) => {
            setPageSize(val);
            setPage(1);
          }}
          onPageChange={setPage}
          onResetFilters={handleResetFilters}
          pageResult={pageResult}
          kpis={filterResult.kpis}
          issues={filterResult.sanitized.issues}
          timings={{
            seedMs: seedResult.seedMs,
            validateMs: filterResult.validateMs,
            filterMs: filterResult.filterMs,
            paginateMs: pageResult.paginateMs,
            seedRejectedCount: seedResult.rejectedCount,
          }}
          totalSeededCount={seedResult.records.length}
          cohortSummaries={cohortSummaries}
          filteredRecords={filterResult.filteredRecords}
        />
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="container-frame py-10">
          <div className="footer-grid">
            <div className="space-y-2">
              <p
                className="text-base font-bold text-slate-900"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {ATTENDANCE_CONFIG.portalName}
              </p>
              <p className="text-sm text-slate-600 prose-measure">
                Student attendance ledger and departmental reporting workspace for {ATTENDANCE_CONFIG.academicTerm}.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">Sections</h2>
              <ul className="space-y-1.5 text-sm text-slate-600">
                <li><a href="#overview" className="hover:text-slate-900">Overview</a></li>
                <li><a href="#records" className="hover:text-slate-900">Attendance records</a></li>
                <li><a href="#cohorts" className="hover:text-slate-900">Department cohorts</a></li>
                <li><a href="#metrics" className="hover:text-slate-900">Measured timings</a></li>
              </ul>
            </div>
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">Data controls</h2>
              <ul className="space-y-1.5 text-sm text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Download filtered CSV
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Reset all filters
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <p className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500">
            &copy; 2026 {ATTENDANCE_CONFIG.portalName}. Deterministic client-side dataset for {ATTENDANCE_CONFIG.academicTerm}.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AttendancePortalApp />
    </ErrorBoundary>
  );
}
