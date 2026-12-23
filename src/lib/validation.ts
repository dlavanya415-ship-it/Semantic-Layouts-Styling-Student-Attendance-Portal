import {
  AttendanceConfig,
  AttendanceRecord,
  AttendanceStatus,
  RawFilterParams,
  SanitizedFilterParams,
  SortField,
  ValidationIssue,
} from '../types/attendance';

// Strips ASCII C0 controls, DEL, C1 controls, and zero-width format characters.
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const VALID_STATUSES = new Set<string>(Object.values(AttendanceStatus));
const VALID_SORTS = new Set<string>(Object.values(SortField));

export function stripControlChars(input: string): string {
  return input.replace(CONTROL_CHAR_REGEX, '');
}

export interface QuerySanitizationResult {
  value: string;
  issues: ValidationIssue[];
}

export function sanitizeQueryInput(
  raw: unknown,
  maxLength: number
): QuerySanitizationResult {
  const issues: ValidationIssue[] = [];

  if (raw === null || raw === undefined) {
    return {value: '', issues};
  }

  if (typeof raw !== 'string') {
    issues.push({
      field: 'query',
      code: 'NON_STRING_QUERY',
      message: 'Search query must be text. Input was cleared.',
    });
    return {value: '', issues};
  }

  const stripped = stripControlChars(raw);
  if (stripped.length !== raw.length) {
    issues.push({
      field: 'query',
      code: 'CONTROL_CHARS_STRIPPED',
      message: 'Unsupported control characters were removed from the search query.',
    });
  }

  const collapsed = stripped.replace(/\s+/g, ' ').trim();
  if (collapsed.length === 0) {
    return {value: '', issues};
  }

  const safeMax = Number.isFinite(maxLength) && maxLength > 0 ? Math.trunc(maxLength) : 120;
  if (collapsed.length > safeMax) {
    issues.push({
      field: 'query',
      code: 'QUERY_TRUNCATED',
      message: `Search query exceeded ${safeMax} characters and was trimmed to fit.`,
    });
    return {value: collapsed.slice(0, safeMax), issues};
  }

  return {value: collapsed, issues};
}

export function clampPageSize(
  raw: unknown,
  defaultSize: number,
  minSize: number,
  maxSize: number
): {value: number; issue?: ValidationIssue} {
  const safeMin = Math.max(1, Math.trunc(minSize));
  const safeMax = Math.max(safeMin, Math.trunc(maxSize));
  const safeDefault = Math.min(safeMax, Math.max(safeMin, Math.trunc(defaultSize)));

  if (raw === null || raw === undefined || raw === '') {
    return {value: safeDefault};
  }

  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed)) {
    return {
      value: safeDefault,
      issue: {
        field: 'pageSize',
        code: 'INVALID_PAGE_SIZE',
        message: `Page size must be a valid number. Reset to ${safeDefault}.`,
      },
    };
  }

  const truncated = Math.trunc(parsed);
  if (truncated < safeMin) {
    return {
      value: safeMin,
      issue: {
        field: 'pageSize',
        code: 'PAGE_SIZE_MIN_CLAMP',
        message: `Page size was raised to the minimum allowed value (${safeMin}).`,
      },
    };
  }

  if (truncated > safeMax) {
    return {
      value: safeMax,
      issue: {
        field: 'pageSize',
        code: 'PAGE_SIZE_MAX_CLAMP',
        message: `Page size was capped at the maximum allowed value (${safeMax}).`,
      },
    };
  }

  return {value: truncated};
}

export function clampPage(
  raw: unknown,
  totalPages: number
): {value: number; clamped: boolean; issue?: ValidationIssue} {
  const maxPage = Math.max(1, Math.trunc(totalPages));

  if (raw === null || raw === undefined || raw === '') {
    return {value: 1, clamped: false};
  }

  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed)) {
    return {
      value: 1,
      clamped: true,
      issue: {
        field: 'page',
        code: 'INVALID_PAGE',
        message: 'Requested page number was invalid and reset to page 1.',
      },
    };
  }

  const truncated = Math.trunc(parsed);
  if (truncated < 1) {
    return {
      value: 1,
      clamped: true,
      issue: {
        field: 'page',
        code: 'PAGE_MIN_CLAMP',
        message: 'Page numbers start at 1. Showing page 1.',
      },
    };
  }

  if (truncated > maxPage) {
    return {
      value: maxPage,
      clamped: true,
      issue: {
        field: 'page',
        code: 'PAGE_MAX_CLAMP',
        message: `Requested page exceeded the last page. Showing page ${maxPage}.`,
      },
    };
  }

  return {value: truncated, clamped: false};
}

function sanitizeIsoDate(raw: unknown): {value: string; issue?: ValidationIssue} {
  if (raw === null || raw === undefined || raw === '') {
    return {value: ''};
  }
  if (typeof raw !== 'string') {
    return {
      value: '',
      issue: {
        field: 'date',
        code: 'INVALID_DATE_TYPE',
        message: 'Date filter must be formatted as YYYY-MM-DD.',
      },
    };
  }
  const cleaned = stripControlChars(raw).trim();
  if (cleaned === '') {
    return {value: ''};
  }
  if (!ISO_DATE_REGEX.test(cleaned)) {
    return {
      value: '',
      issue: {
        field: 'date',
        code: 'INVALID_DATE_FORMAT',
        message: `Ignored invalid date "${cleaned.slice(0, 24)}". Use YYYY-MM-DD.`,
      },
    };
  }
  const parsed = Date.parse(`${cleaned}T00:00:00Z`);
  if (Number.isNaN(parsed)) {
    return {
      value: '',
      issue: {
        field: 'date',
        code: 'INVALID_DATE_VALUE',
        message: `Ignored nonexistent date "${cleaned}".`,
      },
    };
  }
  return {value: cleaned};
}

export function validateFilterParams(
  raw: RawFilterParams,
  config: AttendanceConfig
): SanitizedFilterParams {
  const issues: ValidationIssue[] = [];

  const queryResult = sanitizeQueryInput(raw.query, config.maxQueryLength);
  issues.push(...queryResult.issues);

  let status: AttendanceStatus | 'All' = 'All';
  if (raw.status !== undefined && raw.status !== null && raw.status !== '' && raw.status !== 'All') {
    if (typeof raw.status === 'string' && VALID_STATUSES.has(raw.status)) {
      status = raw.status as AttendanceStatus;
    } else {
      issues.push({
        field: 'status',
        code: 'INVALID_STATUS',
        message: 'Unrecognized attendance status filter. Reset to All.',
      });
    }
  }

  let department = 'All';
  const allowedDepartments = new Set(config.departments);
  if (
    raw.department !== undefined &&
    raw.department !== null &&
    raw.department !== '' &&
    raw.department !== 'All'
  ) {
    if (typeof raw.department === 'string' && allowedDepartments.has(raw.department)) {
      department = raw.department;
    } else {
      issues.push({
        field: 'department',
        code: 'INVALID_DEPARTMENT',
        message: 'Unrecognized department filter. Reset to All.',
      });
    }
  }

  const fromDateResult = sanitizeIsoDate(raw.dateFrom);
  if (fromDateResult.issue) issues.push(fromDateResult.issue);
  const toDateResult = sanitizeIsoDate(raw.dateTo);
  if (toDateResult.issue) issues.push(toDateResult.issue);

  let dateFrom = fromDateResult.value;
  let dateTo = toDateResult.value;
  if (dateFrom && dateTo && dateFrom > dateTo) {
    issues.push({
      field: 'date',
      code: 'DATE_RANGE_SWAPPED',
      message: 'Start date was after end date; range was automatically ordered.',
    });
    const swap = dateFrom;
    dateFrom = dateTo;
    dateTo = swap;
  }

  let sort: SortField = SortField.DateDesc;
  if (raw.sort !== undefined && raw.sort !== null && raw.sort !== '') {
    if (typeof raw.sort === 'string' && VALID_SORTS.has(raw.sort)) {
      sort = raw.sort as SortField;
    } else {
      issues.push({
        field: 'sort',
        code: 'INVALID_SORT',
        message: 'Unrecognized sort order. Reset to newest sessions first.',
      });
    }
  }

  const pageSizeResult = clampPageSize(
    raw.pageSize,
    config.defaultPageSize,
    config.minPageSize,
    config.maxPageSize
  );
  if (pageSizeResult.issue) issues.push(pageSizeResult.issue);

  const pageRaw = raw.page;
  let page = 1;
  if (pageRaw !== undefined && pageRaw !== null && pageRaw !== '') {
    const parsedPage = typeof pageRaw === 'number' ? pageRaw : Number(pageRaw);
    if (!Number.isFinite(parsedPage) || Math.trunc(parsedPage) < 1) {
      issues.push({
        field: 'page',
        code: 'PAGE_MIN_CLAMP',
        message: 'Page number must be 1 or greater. Reset to page 1.',
      });
      page = 1;
    } else {
      page = Math.trunc(parsedPage);
    }
  }

  return {
    query: queryResult.value,
    status,
    department,
    dateFrom,
    dateTo,
    sort,
    page,
    pageSize: pageSizeResult.value,
    issues,
  };
}

export function validateAttendanceRecord(record: unknown): record is AttendanceRecord {
  if (!record || typeof record !== 'object') return false;
  const candidate = record as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || candidate.id.length === 0) return false;
  if (typeof candidate.studentId !== 'string' || candidate.studentId.length === 0) return false;
  if (typeof candidate.studentName !== 'string' || candidate.studentName.trim().length === 0) return false;
  if (typeof candidate.department !== 'string' || candidate.department.trim().length === 0) return false;
  if (typeof candidate.courseCode !== 'string' || candidate.courseCode.trim().length === 0) return false;
  if (typeof candidate.sessionDate !== 'string' || !ISO_DATE_REGEX.test(candidate.sessionDate)) return false;
  if (typeof candidate.status !== 'string' || !VALID_STATUSES.has(candidate.status)) return false;
  if (typeof candidate.minutesLate !== 'number' || !Number.isFinite(candidate.minutesLate) || candidate.minutesLate < 0) {
    return false;
  }
  return true;
}

/**
 * Neutralizes CSV formula injection for spreadsheet applications (OWASP guidance).
 */
export function escapeCsvCell(raw: unknown): string {
  const base = stripControlChars(String(raw ?? '')).replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(base) ? `'${base}` : base;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
