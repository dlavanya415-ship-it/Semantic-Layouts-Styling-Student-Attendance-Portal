import {
  AttendanceConfig,
  AttendanceRecord,
  AttendanceStatus,
  CohortSummary,
  FilterResult,
  KpiMetrics,
  PageResult,
  RawFilterParams,
  SortField,
} from '../types/attendance';
import {
  clampPage,
  escapeCsvCell,
  validateAttendanceRecord,
  validateFilterParams,
} from './validation';

const FIRST_NAMES = [
  'Aarav', 'Maya', 'Liam', 'Sophia', 'Noah', 'Priya', 'Ethan', 'Hannah',
  'Lucas', 'Zara', 'Mateo', 'Chloe', 'Amara', 'Daniel', 'Nadia', 'Samuel',
  'Elena', 'Owen', 'Mei', 'Caleb', 'Amina', 'Julian', 'Leila', 'Benjamin',
  'Kiran', 'Isabella', 'David', 'Sora', 'Gabriel', 'Tessa', 'Rohan', 'Claire',
  'Isaac', 'Fatima', 'Henry', 'Naomi', 'Omar', 'Grace', 'Victor', 'Eva',
];

const LAST_NAMES = [
  'Patel', 'Nguyen', 'Garcia', 'Miller', 'Kim', 'Okafor', 'Chen', 'Bennett',
  'Alvarez', 'Sharma', 'Foster', 'Haddad', 'Brooks', 'Ibrahim', 'Park', 'Hayes',
  'Morales', 'Singh', 'Collins', 'Nakamura', 'Diaz', 'Rahman', 'Stewart', 'Wu',
  'Mendez', 'Kapoor', 'Reed', 'Santos', 'Ali', 'Turner', 'Das', 'Murphy',
  'Reyes', 'Bhat', 'Price', 'Kowalski', 'Silva', 'Ross', 'Chowdhury', 'Ward',
];

const COURSE_BY_DEPT: Record<string, Array<{code: string; instructor: string}>> = {
  'Computer Science': [
    {code: 'CS-201', instructor: 'Dr. Helena Vance'},
    {code: 'CS-304', instructor: 'Prof. Arjun Mehta'},
    {code: 'CS-412', instructor: 'Dr. Marcus Lin'},
  ],
  'Applied Mathematics': [
    {code: 'MATH-210', instructor: 'Prof. Ruth Alvarez'},
    {code: 'MATH-318', instructor: 'Dr. Tomas Novak'},
    {code: 'STAT-302', instructor: 'Prof. Mei-Ling Zhou'},
  ],
  'Mechanical Engineering': [
    {code: 'ME-205', instructor: 'Dr. Kenneth Osei'},
    {code: 'ME-330', instructor: 'Prof. Nadia Farrell'},
    {code: 'ME-415', instructor: 'Dr. Robert Sato'},
  ],
  'Life Sciences': [
    {code: 'BIO-140', instructor: 'Dr. Simone Laurent'},
    {code: 'BIO-265', instructor: 'Prof. Vikram Rao'},
    {code: 'GEN-310', instructor: 'Dr. Rachel Kim'},
  ],
  Economics: [
    {code: 'ECON-202', instructor: 'Prof. Daniel Brooks'},
    {code: 'ECON-315', instructor: 'Dr. Amira Hassan'},
    {code: 'FIN-240', instructor: 'Prof. Claire Moreau'},
  ],
  Architecture: [
    {code: 'ARCH-110', instructor: 'Prof. Mateo Silva'},
    {code: 'ARCH-225', instructor: 'Dr. Ingrid Holm'},
    {code: 'URB-308', instructor: 'Prof. Tariq Mansoor'},
  ],
};

const SECTIONS = ['A', 'B', 'C', 'D'];
const ATTENDANCE_NOTES: Record<AttendanceStatus, string[]> = {
  [AttendanceStatus.Present]: ['', '', '', 'On time', 'Lab check-in'],
  [AttendanceStatus.Late]: ['Transit delay', 'Arrived after roll call', 'Weather delay'],
  [AttendanceStatus.Absent]: ['Unexcused absence', 'No prior notice', 'Follow-up requested'],
  [AttendanceStatus.Excused]: ['Medical documentation', 'University travel', 'Approved leave'],
};

/** Pre-generated ISO dates for the 60 instructional days of Fall 2026. */
const SESSION_DATES: string[] = (() => {
  const dates: string[] = [];
  const cursor = new Date(Date.UTC(2026, 8, 1)); // Sept 1, 2026
  while (dates.length < 60) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      const y = cursor.getUTCFullYear();
      const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cursor.getUTCDate()).padStart(2, '0');
      dates.push(`${y}-${m}-${d}`);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
})();

/** Deterministic Mulberry32 PRNG for reproducible datasets across tests and sessions. */
function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedResult {
  records: AttendanceRecord[];
  seedMs: number;
  rejectedCount: number;
}

export function seedAttendanceRecords(
  count: number,
  seed: number,
  departments: string[]
): SeedResult {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.trunc(count) : 0;
  const start = performance.now();

  if (safeCount === 0 || departments.length === 0) {
    return {
      records: [],
      seedMs: performance.now() - start,
      rejectedCount: 0,
    };
  }

  const rand = createPrng(seed);
  const deptCourses = departments.map((dept) => ({
    department: dept,
    courses: COURSE_BY_DEPT[dept] ?? [{code: 'GEN-101', instructor: 'Prof. Faculty Lead'}],
  }));

  const studentPoolSize = Math.max(400, Math.min(2500, Math.ceil(safeCount / 18)));
  const studentNames: string[] = new Array(studentPoolSize);
  const studentIds: string[] = new Array(studentPoolSize);
  for (let s = 0; s < studentPoolSize; s++) {
    const first = FIRST_NAMES[s % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor(s / FIRST_NAMES.length + s * 3) % LAST_NAMES.length];
    studentNames[s] = `${first} ${last}`;
    studentIds[s] = `AW-${String(100001 + s)}`;
  }

  const records: AttendanceRecord[] = [];
  let rejectedCount = 0;

  for (let i = 0; i < safeCount; i++) {
    const studentIdx = Math.floor(rand() * studentPoolSize);
    const deptBucket = deptCourses[i % deptCourses.length];
    const course = deptBucket.courses[Math.floor(rand() * deptBucket.courses.length)];
    const section = SECTIONS[Math.floor(rand() * SECTIONS.length)];
    const sessionDate = SESSION_DATES[Math.floor(rand() * SESSION_DATES.length)];

    // Slightly varied reliability by department for realistic cohort summaries
    const deptBias = (i % deptCourses.length) * 0.012;
    const roll = rand();
    let status: AttendanceStatus;
    let minutesLate = 0;
    if (roll < 0.81 - deptBias * 0.5) {
      status = AttendanceStatus.Present;
    } else if (roll < 0.90) {
      status = AttendanceStatus.Late;
      minutesLate = 4 + Math.floor(rand() * 24);
    } else if (roll < 0.96 + deptBias * 0.2) {
      status = AttendanceStatus.Absent;
    } else {
      status = AttendanceStatus.Excused;
    }

    const noteChoices = ATTENDANCE_NOTES[status];
    const note = noteChoices[Math.floor(rand() * noteChoices.length)];
    const studentId = studentIds[studentIdx];
    const studentName = studentNames[studentIdx];
    const id = `REC-${String(i + 1).padStart(5, '0')}`;

    const record: AttendanceRecord = {
      id,
      studentId,
      studentName,
      department: deptBucket.department,
      courseCode: course.code,
      section,
      sessionDate,
      instructor: course.instructor,
      status,
      minutesLate,
      note,
      searchIndex: `${id} ${studentId} ${studentName} ${deptBucket.department} ${course.code} ${course.instructor} ${status} ${note}`.toLowerCase(),
    };

    if (validateAttendanceRecord(record)) {
      records.push(record);
    } else {
      rejectedCount += 1;
    }
  }

  return {
    records,
    seedMs: performance.now() - start,
    rejectedCount,
  };
}

export function computeKpis(records: AttendanceRecord[]): KpiMetrics {
  const totalRecords = records.length;
  if (totalRecords === 0) {
    return {
      totalRecords: 0,
      presentCount: 0,
      lateCount: 0,
      absentCount: 0,
      excusedCount: 0,
      attendanceRate: 0,
      avgMinutesLate: 0,
    };
  }

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let excusedCount = 0;
  let lateMinutesSum = 0;

  for (let i = 0; i < totalRecords; i++) {
    const r = records[i];
    if (r.status === AttendanceStatus.Present) {
      presentCount++;
    } else if (r.status === AttendanceStatus.Late) {
      lateCount++;
      lateMinutesSum += r.minutesLate;
    } else if (r.status === AttendanceStatus.Absent) {
      absentCount++;
    } else {
      excusedCount++;
    }
  }

  const countedBase = presentCount + lateCount + absentCount;
  const attendanceRate =
    countedBase > 0 ? ((presentCount + lateCount) / countedBase) * 100 : 100;
  const avgMinutesLate = lateCount > 0 ? lateMinutesSum / lateCount : 0;

  return {
    totalRecords,
    presentCount,
    lateCount,
    absentCount,
    excusedCount,
    attendanceRate,
    avgMinutesLate,
  };
}

export function filterAttendanceRecords(
  records: AttendanceRecord[],
  rawParams: RawFilterParams,
  config: AttendanceConfig
): FilterResult & {sanitized: ReturnType<typeof validateFilterParams>} {
  const validateStart = performance.now();
  const sanitized = validateFilterParams(rawParams, config);
  const validateMs = performance.now() - validateStart;

  const filterStart = performance.now();
  const hasQuery = sanitized.query.length > 0;
  const needle = hasQuery ? sanitized.query.toLowerCase() : '';
  const filterStatus = sanitized.status !== 'All';
  const filterDept = sanitized.department !== 'All';
  const filterFrom = sanitized.dateFrom.length > 0;
  const filterTo = sanitized.dateTo.length > 0;

  const matched: AttendanceRecord[] =
    !hasQuery && !filterStatus && !filterDept && !filterFrom && !filterTo
      ? records.slice()
      : [];

  if (hasQuery || filterStatus || filterDept || filterFrom || filterTo) {
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (filterStatus && r.status !== sanitized.status) continue;
      if (filterDept && r.department !== sanitized.department) continue;
      if (filterFrom && r.sessionDate < sanitized.dateFrom) continue;
      if (filterTo && r.sessionDate > sanitized.dateTo) continue;
      if (hasQuery && !r.searchIndex.includes(needle)) continue;
      matched.push(r);
    }
  }

  // Sort deterministically
  switch (sanitized.sort) {
    case SortField.DateAsc:
      matched.sort((a, b) =>
        a.sessionDate === b.sessionDate
          ? a.id.localeCompare(b.id)
          : a.sessionDate < b.sessionDate
          ? -1
          : 1
      );
      break;
    case SortField.NameAsc:
      matched.sort((a, b) =>
        a.studentName === b.studentName
          ? a.id.localeCompare(b.id)
          : a.studentName < b.studentName
          ? -1
          : 1
      );
      break;
    case SortField.IdAsc:
      matched.sort((a, b) => (a.studentId < b.studentId ? -1 : a.studentId > b.studentId ? 1 : 0));
      break;
    case SortField.StatusAsc:
      matched.sort((a, b) =>
        a.status === b.status ? a.id.localeCompare(b.id) : a.status < b.status ? -1 : 1
      );
      break;
    case SortField.DateDesc:
    default:
      matched.sort((a, b) =>
        a.sessionDate === b.sessionDate
          ? a.id.localeCompare(b.id)
          : a.sessionDate > b.sessionDate
          ? -1
          : 1
      );
      break;
  }

  const kpis = computeKpis(matched);
  const filterMs = performance.now() - filterStart;

  return {
    filteredRecords: matched,
    kpis,
    validateMs,
    filterMs,
    sanitized,
  };
}

export function paginateRecords(
  records: AttendanceRecord[],
  requestedPage: unknown,
  requestedPageSize: number
): PageResult {
  const start = performance.now();
  const totalItems = records.length;
  const safePageSize = Math.max(1, Math.trunc(requestedPageSize));
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const pageCheck = clampPage(requestedPage, totalPages);
  const startIndex = totalItems === 0 ? 0 : (pageCheck.value - 1) * safePageSize;
  const endIndex = totalItems === 0 ? 0 : Math.min(totalItems, startIndex + safePageSize);
  const items = totalItems === 0 ? [] : records.slice(startIndex, endIndex);

  return {
    items,
    page: pageCheck.value,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    paginateMs: performance.now() - start,
    pageClamped: pageCheck.clamped,
  };
}

export function computeCohortSummaries(
  records: AttendanceRecord[],
  departments: string[]
): CohortSummary[] {
  const buckets = new Map<
    string,
    {
      totalSessions: number;
      presentCount: number;
      lateCount: number;
      absentCount: number;
      excusedCount: number;
      leadInstructor: string;
      topCourseCode: string;
    }
  >();

  for (const dept of departments) {
    const courses = COURSE_BY_DEPT[dept];
    buckets.set(dept, {
      totalSessions: 0,
      presentCount: 0,
      lateCount: 0,
      absentCount: 0,
      excusedCount: 0,
      leadInstructor: courses?.[0]?.instructor ?? 'Faculty Lead',
      topCourseCode: courses?.[0]?.code ?? 'GEN-101',
    });
  }

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    let entry = buckets.get(r.department);
    if (!entry) {
      entry = {
        totalSessions: 0,
        presentCount: 0,
        lateCount: 0,
        absentCount: 0,
        excusedCount: 0,
        leadInstructor: r.instructor,
        topCourseCode: r.courseCode,
      };
      buckets.set(r.department, entry);
    }
    entry.totalSessions += 1;
    if (r.status === AttendanceStatus.Present) entry.presentCount += 1;
    else if (r.status === AttendanceStatus.Late) entry.lateCount += 1;
    else if (r.status === AttendanceStatus.Absent) entry.absentCount += 1;
    else entry.excusedCount += 1;
  }

  const summaries: CohortSummary[] = [];
  for (const [department, entry] of buckets.entries()) {
    const countedBase = entry.presentCount + entry.lateCount + entry.absentCount;
    const attendanceRate =
      countedBase > 0 ? ((entry.presentCount + entry.lateCount) / countedBase) * 100 : 0;
    summaries.push({
      department,
      totalSessions: entry.totalSessions,
      presentCount: entry.presentCount,
      lateCount: entry.lateCount,
      absentCount: entry.absentCount,
      excusedCount: entry.excusedCount,
      attendanceRate,
      leadInstructor: entry.leadInstructor,
      topCourseCode: entry.topCourseCode,
    });
  }

  return summaries;
}

export function buildSafeCsv(records: AttendanceRecord[]): string {
  const header = [
    'Record ID',
    'Student ID',
    'Student Name',
    'Department',
    'Course Code',
    'Section',
    'Session Date',
    'Instructor',
    'Status',
    'Minutes Late',
    'Note',
  ]
    .map(escapeCsvCell)
    .join(',');

  const lines = new Array<string>(records.length + 1);
  lines[0] = header;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    lines[i + 1] = [
      r.id,
      r.studentId,
      r.studentName,
      r.department,
      r.courseCode,
      r.section,
      r.sessionDate,
      r.instructor,
      r.status,
      r.minutesLate,
      r.note,
    ]
      .map(escapeCsvCell)
      .join(',');
  }

  return lines.join('\n');
}
