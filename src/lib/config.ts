import rawJsonConfig from '../../config/attendance.config.json';
import {AttendanceConfig} from '../types/attendance';

function parseBoundedInt(
  envValue: unknown,
  fallback: number,
  min: number,
  max: number
): {value: number; source: 'env' | 'json'} {
  if (typeof envValue === 'string' && envValue.trim() !== '') {
    const parsed = Number(envValue.trim());
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, Math.trunc(parsed)));
      return {value: clamped, source: 'env'};
    }
  }
  const safeFallback = Number.isFinite(fallback)
    ? Math.min(max, Math.max(min, Math.trunc(fallback)))
    : min;
  return {value: safeFallback, source: 'json'};
}

function getEnvRecord(): Record<string, string | undefined> {
  try {
    return (import.meta.env ?? {}) as Record<string, string | undefined>;
  } catch {
    return {};
  }
}

export function loadAttendanceConfig(
  envOverrides?: Record<string, string | undefined>
): AttendanceConfig {
  const env = envOverrides ?? getEnvRecord();

  const datasetSize = parseBoundedInt(
    env.VITE_DATASET_SIZE,
    rawJsonConfig.datasetSize,
    0,
    250_000
  );
  const maxPageSize = parseBoundedInt(
    env.VITE_MAX_PAGE_SIZE,
    rawJsonConfig.maxPageSize,
    10,
    500
  );
  const minPageSize = Math.min(
    maxPageSize.value,
    Math.max(1, Math.trunc(rawJsonConfig.minPageSize))
  );
  const defaultPageSize = parseBoundedInt(
    env.VITE_DEFAULT_PAGE_SIZE,
    rawJsonConfig.defaultPageSize,
    minPageSize,
    maxPageSize.value
  );
  const maxQueryLength = parseBoundedInt(
    env.VITE_MAX_QUERY_LENGTH,
    rawJsonConfig.maxQueryLength,
    8,
    500
  );
  const prngSeed = parseBoundedInt(
    env.VITE_PRNG_SEED,
    rawJsonConfig.prngSeed,
    1,
    2_147_483_646
  );
  const seedBudget = parseBoundedInt(
    env.VITE_SEED_BUDGET_MS,
    rawJsonConfig.performanceBudgetsMs.seed,
    10,
    60_000
  );
  const filterBudget = parseBoundedInt(
    env.VITE_FILTER_BUDGET_MS,
    rawJsonConfig.performanceBudgetsMs.filter,
    5,
    10_000
  );
  const paginateBudget = Math.max(
    1,
    Math.trunc(rawJsonConfig.performanceBudgetsMs.paginate)
  );

  return {
    portalName: rawJsonConfig.portalName,
    academicTerm: rawJsonConfig.academicTerm,
    datasetSize: datasetSize.value,
    defaultPageSize: defaultPageSize.value,
    maxPageSize: maxPageSize.value,
    minPageSize,
    maxQueryLength: maxQueryLength.value,
    prngSeed: prngSeed.value,
    performanceBudgetsMs: {
      seed: seedBudget.value,
      filter: filterBudget.value,
      paginate: paginateBudget,
    },
    attendanceThresholds: {
      healthyRate: rawJsonConfig.attendanceThresholds.healthyRate,
      warningRate: rawJsonConfig.attendanceThresholds.warningRate,
    },
    departments: [...rawJsonConfig.departments],
    configSource: {
      datasetSize: datasetSize.source,
      defaultPageSize: defaultPageSize.source,
      maxPageSize: maxPageSize.source,
      maxQueryLength: maxQueryLength.source,
      seedBudgetMs: seedBudget.source,
      filterBudgetMs: filterBudget.source,
    },
  };
}

export const ATTENDANCE_CONFIG: AttendanceConfig = loadAttendanceConfig();
