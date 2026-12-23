import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import App from '../App';
import {AttendanceTable} from '../components/AttendanceTable';
import {ErrorBoundary} from '../components/ErrorBoundary';
import {AttendanceStatus, SortField} from '../types/attendance';

function ThrowingChild(): never {
  throw new Error('Simulated render crash');
}

describe('semantic HTML5 landmarks, accessibility, and XSS hygiene', () => {
  it('renders all required HTML5 landmark elements', () => {
    const {container} = render(<App />);

    expect(container.querySelector('header')).not.toBeNull();
    expect(container.querySelector('nav')).not.toBeNull();
    expect(container.querySelector('main')).not.toBeNull();
    expect(container.querySelector('section')).not.toBeNull();
    expect(container.querySelector('aside')).not.toBeNull();
    expect(container.querySelector('article')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();

    expect(screen.getByRole('heading', {level: 1})).toBeInTheDocument();
    expect(screen.getByRole('table', {name: /student attendance records/i})).toBeInTheDocument();
    expect(screen.getByRole('navigation', {name: /primary navigation/i})).toBeInTheDocument();
    expect(screen.getByRole('navigation', {name: /pagination/i})).toBeInTheDocument();
  });

  it('renders untrusted HTML/script strings strictly as plain text (XSS safe)', () => {
    const xssName = '<script>window.__xss=true</script>';
    const xssNote = '<img src=x onerror="window.__xss=true" />';

    const {container} = render(
      <AttendanceTable
        records={[
          {
            id: 'REC-99999',
            studentId: 'AW-999999',
            studentName: xssName,
            department: 'Computer Science',
            courseCode: 'CS-201',
            section: 'A',
            sessionDate: '2026-09-10',
            instructor: 'Dr. Test',
            status: AttendanceStatus.Present,
            minutesLate: 0,
            note: xssNote,
            searchIndex: '',
          },
        ]}
        sort={SortField.DateDesc}
        onSortChange={vi.fn()}
        totalItems={1}
        startIndex={0}
        endIndex={1}
        onClearFilters={vi.fn()}
      />
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(xssName)).toBeInTheDocument();
    expect(screen.getByText(xssNote)).toBeInTheDocument();
  });

  it('catches render errors inside ErrorBoundary and displays recovery UI', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/simulated render crash/i)).toBeInTheDocument();
    expect(screen.getByRole('button', {name: /reload portal/i})).toBeInTheDocument();
    spy.mockRestore();
  });
});
