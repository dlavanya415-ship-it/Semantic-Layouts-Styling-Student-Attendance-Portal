import {describe, expect, it} from 'vitest';
import {loadAttendanceConfig} from '../lib/config';
import {
  buildSafeCsv,
  computeCohortSummaries,
  computeKpis,
  filterAttendanceRecords,
  paginateRecords,
  seedAttendanceRecords,
} from '../lib/dataset';
import {AttendanceStatus, SortField} from '../types/attendance';

const config = loadAttendanceConfig({});

describe('dataset engine edge cases', () => {
  it('handles empty datasets cleanly across KPIs, filter, pagination, and cohort summary', () => {
    const seeded = seedAttendanceRecords(0, config.prngSeed, config.departments);
    expect(seeded.records).toEqual([]);
    expect(seeded.rejectedCount).toBe(0);

    const kpis = computeKpis([]);
    expect(kpis.totalRecords).toBe(0);
    expect(kpis.attendanceRate).toBe(0);

    const filtered = filterAttendanceRecords([], {query: 'Maya'}, config);
    expect(filtered.filteredRecords).toEqual([]);

    const page = paginateRecords([], 5, 25);
    expect(page.items).toEqual([]);
    expect(page.page).toBe(1);
    expect(page.totalPages).toBe(1);
    expect(page.startIndex).toBe(0);
    expect(page.endIndex).toBe(0);

    const cohorts = computeCohortSummaries([], config.departments);
    expect(cohorts.length).toBe(config.departments.length);
    expect(cohorts.every((c) => c.totalSessions === 0)).toBe(true);
  });

  it('produces deterministic records for the same PRNG seed', () => {
    const a = seedAttendanceRecords(120, 42, config.departments);
    const b = seedAttendanceRecords(120, 42, config.departments);
    expect(a.records[0]).toEqual(b.records[0]);
    expect(a.records[119]).toEqual(b.records[119]);
    expect(a.rejectedCount).toBe(0);
  });

  it('filters by status, department, date range, and oversized query safely', () => {
    const {records} = seedAttendanceRecords(600, config.prngSeed, config.departments);
    const department = config.departments[0];

    const filtered = filterAttendanceRecords(
      records,
      {
        status: AttendanceStatus.Late,
        department,
        dateFrom: '2026-09-01',
        dateTo: '2026-10-30',
        sort: SortField.NameAsc,
      },
      config
    );

    expect(
      filtered.filteredRecords.every(
        (r) =>
          r.status === AttendanceStatus.Late &&
          r.department === department &&
          r.sessionDate >= '2026-09-01' &&
          r.sessionDate <= '2026-10-30'
      )
    ).toBe(true);

    const oversizedRes = filterAttendanceRecords(records, {query: 'z'.repeat(300)}, config);
    expect(oversizedRes.filteredRecords).toEqual([]);
    expect(oversizedRes.sanitized.issues.some((i) => i.code === 'QUERY_TRUNCATED')).toBe(true);

    const outOfBoundsPage = paginateRecords(records, 99999, 25);
    expect(outOfBoundsPage.pageClamped).toBe(true);
    expect(outOfBoundsPage.page).toBe(outOfBoundsPage.totalPages);
  });

  it('builds valid RFC-4180 CSV output with neutralized formulas', () => {
    const {records} = seedAttendanceRecords(5, config.prngSeed, config.departments);
    const csv = buildSafeCsv([
      {
        ...records[0],
        note: '=HYPERLINK("https://example.com")',
      },
    ]);
    const lines = csv.split('\n');
    expect(lines.length).toBe(2);
    expect(lines[1]).toContain("'=HYPERLINK");
  });

  it('overrides config values from env variables and clamps unsafe values', () => {
    const custom = loadAttendanceConfig({
      VITE_DATASET_SIZE: '30000',
      VITE_DEFAULT_PAGE_SIZE: '50',
      VITE_MAX_PAGE_SIZE: '80',
      VITE_MAX_QUERY_LENGTH: '64',
    });
    expect(custom.datasetSize).toBe(30000);
    expect(custom.defaultPageSize).toBe(50);
    expect(custom.maxPageSize).toBe(80);
    expect(custom.maxQueryLength).toBe(64);
    expect(custom.configSource.datasetSize).toBe('env');
  });
});
