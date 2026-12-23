import {describe, expect, it} from 'vitest';
import {loadAttendanceConfig} from '../lib/config';
import {
  clampPage,
  clampPageSize,
  escapeCsvCell,
  sanitizeQueryInput,
  stripControlChars,
  validateAttendanceRecord,
  validateFilterParams,
} from '../lib/validation';
import {AttendanceStatus, SortField} from '../types/attendance';

const config = loadAttendanceConfig({});

describe('stripControlChars', () => {
  it('removes ASCII C0, DEL, C1, and zero-width characters', () => {
    const dirty = 'Maya\u0000\u0007\u001F\u007F\u0085\u200B Patel\n';
    expect(stripControlChars(dirty)).toBe('Maya Patel');
  });
});

describe('sanitizeQueryInput', () => {
  it('handles null, undefined, and whitespace-only queries safely', () => {
    expect(sanitizeQueryInput(null, 120)).toEqual({value: '', issues: []});
    expect(sanitizeQueryInput(undefined, 120)).toEqual({value: '', issues: []});
    expect(sanitizeQueryInput('   \t\n  ', 120).value).toBe('');
  });

  it('rejects non-string inputs with an issue', () => {
    const result = sanitizeQueryInput({bad: true}, 120);
    expect(result.value).toBe('');
    expect(result.issues.some((i) => i.code === 'NON_STRING_QUERY')).toBe(true);
  });

  it('strips control characters and reports it', () => {
    const result = sanitizeQueryInput('CS-201\u0000\u001B', 120);
    expect(result.value).toBe('CS-201');
    expect(result.issues.some((i) => i.code === 'CONTROL_CHARS_STRIPPED')).toBe(true);
  });

  it('truncates oversized queries to maxQueryLength', () => {
    const oversized = 'A'.repeat(250);
    const result = sanitizeQueryInput(oversized, config.maxQueryLength);
    expect(result.value.length).toBe(config.maxQueryLength);
    expect(result.issues.some((i) => i.code === 'QUERY_TRUNCATED')).toBe(true);
  });
});

describe('clampPageSize and clampPage', () => {
  it('clamps pageSize within min and max bounds and handles NaN/Infinity', () => {
    expect(clampPageSize(undefined, 25, 10, 100).value).toBe(25);
    expect(clampPageSize(2, 25, 10, 100).value).toBe(10);
    expect(clampPageSize(500, 25, 10, 100).value).toBe(100);
    expect(clampPageSize(Number.NaN, 25, 10, 100).value).toBe(25);
    expect(clampPageSize(Number.POSITIVE_INFINITY, 25, 10, 100).value).toBe(25);
    expect(clampPageSize(37.9, 25, 10, 100).value).toBe(37);
  });

  it('clamps out-of-bounds page requests to [1, totalPages]', () => {
    expect(clampPage(0, 10)).toMatchObject({value: 1, clamped: true});
    expect(clampPage(-5, 10)).toMatchObject({value: 1, clamped: true});
    expect(clampPage(99, 10)).toMatchObject({value: 10, clamped: true});
    expect(clampPage('abc', 10)).toMatchObject({value: 1, clamped: true});
    expect(clampPage(4, 10)).toMatchObject({value: 4, clamped: false});
  });
});

describe('validateFilterParams', () => {
  it('resets invalid status, department, sort, and swaps reversed date ranges', () => {
    const sanitized = validateFilterParams(
      {
        query: '  hello\u0007world  ',
        status: 'NotAStatus',
        department: 'Unknown Dept',
        sort: 'drop-table',
        dateFrom: '2026-10-20',
        dateTo: '2026-09-05',
        page: -3,
        pageSize: 9999,
      },
      config
    );

    expect(sanitized.query).toBe('helloworld');
    expect(sanitized.status).toBe('All');
    expect(sanitized.department).toBe('All');
    expect(sanitized.sort).toBe(SortField.DateDesc);
    expect(sanitized.dateFrom).toBe('2026-09-05');
    expect(sanitized.dateTo).toBe('2026-10-20');
    expect(sanitized.page).toBe(1);
    expect(sanitized.pageSize).toBe(config.maxPageSize);
    expect(sanitized.issues.length).toBeGreaterThanOrEqual(6);
  });

  it('ignores malformed dates', () => {
    const sanitized = validateFilterParams({dateFrom: '2026-99-99', dateTo: 'not-a-date'}, config);
    expect(sanitized.dateFrom).toBe('');
    expect(sanitized.dateTo).toBe('');
    expect(sanitized.issues.some((i) => i.code === 'INVALID_DATE_VALUE' || i.code === 'INVALID_DATE_FORMAT')).toBe(true);
  });
});

describe('validateAttendanceRecord', () => {
  it('rejects incomplete or invalid records', () => {
    expect(validateAttendanceRecord(null)).toBe(false);
    expect(validateAttendanceRecord({})).toBe(false);
    expect(
      validateAttendanceRecord({
        id: 'REC-00001',
        studentId: 'AW-100001',
        studentName: 'Maya Patel',
        department: 'Computer Science',
        courseCode: 'CS-201',
        section: 'A',
        sessionDate: '2026-09-01',
        instructor: 'Dr. Vance',
        status: AttendanceStatus.Present,
        minutesLate: -5,
        note: '',
        searchIndex: '',
      })
    ).toBe(false);
  });
});

describe('escapeCsvCell', () => {
  it('neutralizes spreadsheet formula prefixes and escapes quotes/commas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1-555-0100')).toBe("'+1-555-0100");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell('Smith, "Alex"')).toBe('"Smith, ""Alex"""');
  });
});
