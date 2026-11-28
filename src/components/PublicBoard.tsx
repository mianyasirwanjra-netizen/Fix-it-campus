import { useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import {
  CATEGORIES,
  LOCATIONS,
  STATUSES,
  type CampusReport,
} from '../types/report';
import { ReportCard } from './ReportCard';

interface PublicBoardProps {
  reports: CampusReport[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenReport: () => void;
}

export function PublicBoard({
  reports,
  loading,
  error,
  onRetry,
  onOpenReport,
}: PublicBoardProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [locationFilter, setLocationFilter] = useState<string>('All');

  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      if (statusFilter !== 'All' && report.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && report.category !== categoryFilter)
        return false;
      if (locationFilter !== 'All' && report.location !== locationFilter)
        return false;
      return true;
    });
  }, [reports, statusFilter, categoryFilter, locationFilter]);

  const hasActiveFilters =
    statusFilter !== 'All' ||
    categoryFilter !== 'All' ||
    locationFilter !== 'All';

  function resetFilters() {
    setStatusFilter('All');
    setCategoryFilter('All');
    setLocationFilter('All');
  }

  return (
    <div className="space-y-6 pb-24 sm:pb-10">
      {/* Intro & Primary Action */}
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="max-w-xl">
          <p className="text-xs font-semibold text-emerald-700">
            COMSATS University Lahore
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
            Campus Issue Board
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Report broken facilities around campus or follow live repair
            progress across blocks, hostels, and labs.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReport}
          className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white whitespace-nowrap transition hover:bg-emerald-800 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Report an Issue</span>
        </button>
      </section>

      {/* Filter Bar */}
      <section
        aria-label="Filter campus issues"
        className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="filter-status"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-location"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Location
            </label>
            <select
              id="filter-location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="All">All Locations</option>
              {LOCATIONS.map((location) => (
                <option key={location} value={location}>
                  {location}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
            <span className="tabular-nums text-slate-600">
              Showing {filteredReports.length} of {reports.length} issues
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          </div>
        )}
      </section>

      {/* Main Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-40 rounded-xl bg-slate-200/80" />
              <div className="mt-4 h-4 w-1/3 rounded bg-slate-200/80" />
              <div className="mt-3 h-5 w-2/3 rounded bg-slate-200/80" />
              <div className="mt-3 h-4 w-full rounded bg-slate-200/80" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-7 text-center">
          <p className="text-base font-semibold text-red-900">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Try Again
          </button>
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-xl font-bold text-slate-900">
            No campus issues reported yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[15px] text-slate-600">
            Spotted a broken light, leaking tap, or damaged desk at COMSATS
            Lahore? Submit the first report.
          </p>
          <button
            type="button"
            onClick={onOpenReport}
            className="mt-6 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Report an Issue</span>
          </button>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <h2 className="text-xl font-bold text-slate-900">
            No matching issues found
          </h2>
          <p className="mt-2 text-[15px] text-slate-600">
            Try changing or clearing your filters to view all campus reports.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredReports.map((report) => (
            <ReportCard key={report.id} report={report} />
          ))}
        </div>
      )}
    </div>
  );
}
