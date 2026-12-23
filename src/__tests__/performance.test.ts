import {describe, expect, it} from 'vitest';
import {loadAttendanceConfig} from '../lib/config';
import {filterAttendanceRecords, paginateRecords, seedAttendanceRecords} from '../lib/dataset';
import {AttendanceStatus, SortField} from '../types/attendance';

const config = loadAttendanceConfig({});

describe('45,000-record performance timing budgets', () => {
  it('seeds, validates, filters, and paginates 45,000 records within configured budgets', () => {
    const seeded = seedAttendanceRecords(
      config.datasetSize,
      config.prngSeed,
      config.departments
    );

    expect(seeded.records.length).toBe(45000);
    expect(seeded.rejectedCount).toBe(0);
    expect(seeded.seedMs).toBeLessThanOrEqual(config.performanceBudgetsMs.seed);

    const filtered = filterAttendanceRecords(
      seeded.records,
      {
        query: 'CS-201',
        status: AttendanceStatus.Present,
        department: 'Computer Science',
        sort: SortField.DateDesc,
        page: 1,
        pageSize: config.defaultPageSize,
      },
      config
    );

    expect(filtered.filterMs).toBeLessThanOrEqual(config.performanceBudgetsMs.filter);

    const paged = paginateRecords(filtered.filteredRecords, 1, config.defaultPageSize);
    expect(paged.paginateMs).toBeLessThanOrEqual(config.performanceBudgetsMs.paginate);

    console.info(
      `[perf] dataset=${seeded.records.length} seedMs=${seeded.seedMs.toFixed(2)}ms (budget ${config.performanceBudgetsMs.seed}ms) validateMs=${filtered.validateMs.toFixed(2)}ms filterMs=${filtered.filterMs.toFixed(2)}ms (budget ${config.performanceBudgetsMs.filter}ms) paginateMs=${paged.paginateMs.toFixed(2)}ms (budget ${config.performanceBudgetsMs.paginate}ms) matched=${filtered.filteredRecords.length}`
    );
  });
});
