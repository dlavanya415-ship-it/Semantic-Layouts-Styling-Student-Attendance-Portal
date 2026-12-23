export enum AttendanceStatus {
  Present = 'Present',
  Late = 'Late',
  Absent = 'Absent',
  Excused = 'Excused',
}

export enum SortField {
  DateDesc = 'date-desc',
  DateAsc = 'date-asc',
  NameAsc = 'name-asc',
  IdAsc = 'id-asc',
  StatusAsc = 'status-asc',
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  department: string;
  courseCode: string;
  section: string;
  sessionDate: string; // YYYY-MM-DD
  instructor: string;
  status: AttendanceStatus;
  minutesLate: number;
  note: string;
  /** Precomputed lowercase search index for fast client-side filtering. */
  searchIndex: string;
}

export interface PerformanceBudgets {
  seed: number;
  filter: number;
  paginate: number;
}

export interface AttendanceThresholds {
  healthyRate: number;
  warningRate: number;
}

export interface AttendanceConfig {
  portalName: string;
  academicTerm: string;
  datasetSize: number;
  defaultPageSize: number;
  maxPageSize: number;
  minPageSize: number;
  maxQueryLength: number;
  prngSeed: number;
  performanceBudgetsMs: PerformanceBudgets;
  attendanceThresholds: AttendanceThresholds;
  departments: string[];
  configSource: {
    datasetSize: 'env' | 'json';
    defaultPageSize: 'env' | 'json';
    maxPageSize: 'env' | 'json';
    maxQueryLength: 'env' | 'json';
    seedBudgetMs: 'env' | 'json';
    filterBudgetMs: 'env' | 'json';
  };
}

export interface ValidationIssue {
  field: 'query' | 'page' | 'pageSize' | 'status' | 'department' | 'sort' | 'date';
  code: string;
  message: string;
}

export interface RawFilterParams {
  query?: unknown;
  status?: unknown;
  department?: unknown;
  dateFrom?: unknown;
  dateTo?: unknown;
  sort?: unknown;
  page?: unknown;
  pageSize?: unknown;
}

export interface SanitizedFilterParams {
  query: string;
  status: AttendanceStatus | 'All';
  department: string;
  dateFrom: string;
  dateTo: string;
  sort: SortField;
  page: number;
  pageSize: number;
  issues: ValidationIssue[];
}

export interface KpiMetrics {
  totalRecords: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRate: number;
  avgMinutesLate: number;
}

export interface TimingSnapshot {
  seedMs: number;
  validateMs: number;
  filterMs: number;
  paginateMs: number;
  seedRejectedCount: number;
}

export interface FilterResult {
  filteredRecords: AttendanceRecord[];
  kpis: KpiMetrics;
  validateMs: number;
  filterMs: number;
}

export interface PageResult {
  items: AttendanceRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  paginateMs: number;
  pageClamped: boolean;
}

export interface CohortSummary {
  department: string;
  totalSessions: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRate: number;
  leadInstructor: string;
  topCourseCode: string;
}
