import {
  AlertTriangle,
  Armchair,
  CameraOff,
  CheckCircle2,
  Clock,
  Droplets,
  ShieldAlert,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  STATUSES,
  type CampusReport,
  type ReportCategory,
  type ReportStatus,
  type ReportUrgency,
} from '../types/report';

interface ReportCardProps {
  report: CampusReport;
  adminControls?: {
    isSaving: boolean;
    onStatusChange: (reportId: string, newStatus: ReportStatus) => void;
  };
}

function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function CategoryPlaceholderIcon({ category }: { category: ReportCategory }) {
  switch (category) {
    case 'Electrical':
      return <Zap className="h-6 w-6 text-amber-600/80" aria-hidden="true" />;
    case 'Plumbing':
      return <Droplets className="h-6 w-6 text-sky-600/80" aria-hidden="true" />;
    case 'Cleanliness':
      return <Sparkles className="h-6 w-6 text-emerald-600/80" aria-hidden="true" />;
    case 'Furniture':
      return <Armchair className="h-6 w-6 text-stone-600/80" aria-hidden="true" />;
    case 'Safety':
      return <ShieldAlert className="h-6 w-6 text-red-600/80" aria-hidden="true" />;
    default:
      return <CameraOff className="h-6 w-6 text-slate-400" aria-hidden="true" />;
  }
}

function StatusIndicator({ status }: { status: ReportStatus }) {
  if (status === 'Fixed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Fixed</span>
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800">
        <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>In Progress</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Reported</span>
    </span>
  );
}

function UrgencyIndicator({ urgency }: { urgency: ReportUrgency }) {
  const colorClass =
    urgency === 'High'
      ? 'text-red-700 font-semibold'
      : urgency === 'Medium'
        ? 'text-amber-700 font-medium'
        : 'text-slate-600 font-medium';

  return (
    <span className={`inline-flex items-center gap-1 text-xs ${colorClass}`}>
      {urgency === 'High' && (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{urgency} urgency</span>
    </span>
  );
}

export function ReportCard({ report, adminControls }: ReportCardProps) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
      {report.photoDataUrl ? (
        <div className="aspect-[16/10] w-full bg-slate-100">
          <img
            src={report.photoDataUrl}
            alt={`${report.category} issue at ${report.location}`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 bg-slate-100/75 px-4 text-center text-slate-500">
          <CategoryPlaceholderIcon category={report.category} />
          <span className="text-xs font-medium text-slate-500">
            {report.category} · No photo attached
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <StatusIndicator status={report.status} />
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <UrgencyIndicator urgency={report.urgency} />
        </div>

        <h3 className="text-base font-bold tracking-tight text-slate-900">
          {report.location} <span className="font-normal text-slate-400">/</span>{' '}
          <span className="font-semibold text-slate-700">{report.category}</span>
        </h3>

        <p className="flex-1 text-[15px] leading-relaxed text-slate-600">
          {report.description}
        </p>

        <div className="border-t border-slate-100 pt-3 font-mono text-xs tabular-nums text-slate-500">
          {formatDate(report.createdAt)}
        </div>

        {adminControls && (
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Update status
            </p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {STATUSES.map((statusOption) => {
                const isSelected = report.status === statusOption;
                return (
                  <button
                    key={statusOption}
                    type="button"
                    disabled={adminControls.isSaving || isSelected}
                    onClick={() =>
                      adminControls.onStatusChange(report.id, statusOption)
                    }
                    className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold whitespace-nowrap transition ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-white/80 hover:text-slate-900 disabled:opacity-50'
                    }`}
                  >
                    {statusOption}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
