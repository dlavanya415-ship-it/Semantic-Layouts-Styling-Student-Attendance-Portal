import {ArrowDown, ArrowUp, ArrowUpDown} from 'lucide-react';
import {AttendanceRecord, AttendanceStatus, SortField} from '../types/attendance';

interface AttendanceTableProps {
  records: AttendanceRecord[];
  sort: SortField;
  onSortChange: (nextSort: SortField) => void;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onClearFilters: () => void;
}

function statusTextClass(status: AttendanceStatus): string {
  switch (status) {
    case AttendanceStatus.Present:
      return 'text-green-800 font-semibold';
    case AttendanceStatus.Late:
      return 'text-amber-800 font-semibold';
    case AttendanceStatus.Absent:
      return 'text-red-800 font-semibold';
    case AttendanceStatus.Excused:
      return 'text-slate-600 font-medium';
  }
}

export function AttendanceTable({
  records,
  sort,
  onSortChange,
  totalItems,
  startIndex,
  endIndex,
  onClearFilters,
}: AttendanceTableProps) {
  const handleDateSort = () => {
    onSortChange(sort === SortField.DateDesc ? SortField.DateAsc : SortField.DateDesc);
  };

  const renderSortIcon = (active: boolean, desc = false) => {
    if (!active) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
    }
    return desc ? (
      <ArrowDown className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
    ) : (
      <ArrowUp className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
    );
  };

  if (totalItems === 0) {
    return (
      <div className="px-6 py-14 text-center" role="status">
        <p className="text-base font-semibold text-slate-900">
          No attendance records match your active filters
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Adjust your search query, date window, department, or status selection to bring records back into view.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="btn-transition mt-5 inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Clear all filters
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="attendance-table" aria-label="Student attendance records">
        <caption className="sr-only">
          Showing {startIndex + 1} to {endIndex} of {totalItems.toLocaleString()} matching student attendance records.
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              aria-sort={
                sort === SortField.DateDesc
                  ? 'descending'
                  : sort === SortField.DateAsc
                  ? 'ascending'
                  : 'none'
              }
            >
              <button
                type="button"
                onClick={handleDateSort}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Session date
                {renderSortIcon(
                  sort === SortField.DateDesc || sort === SortField.DateAsc,
                  sort === SortField.DateDesc
                )}
              </button>
            </th>
            <th
              scope="col"
              aria-sort={sort === SortField.IdAsc ? 'ascending' : 'none'}
            >
              <button
                type="button"
                onClick={() => onSortChange(SortField.IdAsc)}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Student ID
                {renderSortIcon(sort === SortField.IdAsc)}
              </button>
            </th>
            <th
              scope="col"
              aria-sort={sort === SortField.NameAsc ? 'ascending' : 'none'}
            >
              <button
                type="button"
                onClick={() => onSortChange(SortField.NameAsc)}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Student
                {renderSortIcon(sort === SortField.NameAsc)}
              </button>
            </th>
            <th scope="col">Course &amp; department</th>
            <th
              scope="col"
              aria-sort={sort === SortField.StatusAsc ? 'ascending' : 'none'}
            >
              <button
                type="button"
                onClick={() => onSortChange(SortField.StatusAsc)}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Status
                {renderSortIcon(sort === SortField.StatusAsc)}
              </button>
            </th>
            <th scope="col" className="!text-right">
              Late (min)
            </th>
            <th scope="col">Instructor &amp; note</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td className="tabular-mono whitespace-nowrap text-slate-700">
                {record.sessionDate}
              </td>
              <td className="tabular-mono whitespace-nowrap text-slate-600">
                {record.studentId}
              </td>
              <td>
                <div className="font-medium text-slate-900">{record.studentName}</div>
                <div className="tabular-mono text-xs text-slate-500">{record.id}</div>
              </td>
              <td>
                <div className="text-slate-900">
                  <span className="tabular-mono font-medium">{record.courseCode}</span>
                  <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-600">Sec {record.section}</span>
                </div>
                <div className="text-xs text-slate-500">{record.department}</div>
              </td>
              <td className="whitespace-nowrap">
                <span className={statusTextClass(record.status)}>{record.status}</span>
              </td>
              <td className="tabular-mono text-right text-slate-700">
                {record.minutesLate > 0 ? record.minutesLate : '0'}
              </td>
              <td className="max-w-[260px]">
                <div className="truncate text-slate-700">{record.instructor}</div>
                <div className="truncate text-xs text-slate-500">
                  {record.note || 'No note recorded'}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
