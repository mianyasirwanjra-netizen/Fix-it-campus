import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
} from 'firebase/firestore';
import { Plus } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicBoard } from './components/PublicBoard';
import { ReportIssueView } from './components/ReportIssueView';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  CATEGORIES,
  LOCATIONS,
  STATUSES,
  URGENCIES,
  type CampusLocation,
  type CampusReport,
  type ReportCategory,
  type ReportStatus,
  type ReportUrgency,
} from './types/report';

type ViewName = 'board' | 'report' | 'admin';

function getViewFromPath(pathname: string): ViewName {
  if (pathname === '/report') return 'report';
  if (pathname === '/admin') return 'admin';
  return 'board';
}

function getPathForView(view: ViewName): string {
  if (view === 'report') return '/report';
  if (view === 'admin') return '/admin';
  return '/';
}

function parseReportDoc(
  id: string,
  data: Record<string, unknown>,
): CampusReport {
  let createdAtIso = new Date().toISOString();
  const rawCreatedAt = data.createdAt as Timestamp | string | undefined;
  if (rawCreatedAt && typeof (rawCreatedAt as Timestamp).toDate === 'function') {
    createdAtIso = (rawCreatedAt as Timestamp).toDate().toISOString();
  } else if (typeof rawCreatedAt === 'string') {
    createdAtIso = rawCreatedAt;
  }

  return {
    id,
    photoDataUrl:
      typeof data.photoDataUrl === 'string' && data.photoDataUrl.length > 0
        ? data.photoDataUrl
        : null,
    location: (LOCATIONS as readonly string[]).includes(String(data.location))
      ? (data.location as CampusLocation)
      : 'Other',
    description: typeof data.description === 'string' ? data.description : '',
    category: (CATEGORIES as readonly string[]).includes(String(data.category))
      ? (data.category as ReportCategory)
      : 'Other',
    urgency: (URGENCIES as readonly string[]).includes(String(data.urgency))
      ? (data.urgency as ReportUrgency)
      : 'Medium',
    status: (STATUSES as readonly string[]).includes(String(data.status))
      ? (data.status as ReportStatus)
      : 'Reported',
    createdAt: createdAtIso,
  };
}

export default function App() {
  const [view, setView] = useState<ViewName>(() =>
    getViewFromPath(window.location.pathname),
  );
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [reports, setReports] = useState<CampusReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [subscribeNonce, setSubscribeNonce] = useState(0);

  const navigate = useCallback((nextView: ViewName) => {
    setView(nextView);
    const targetPath = getPathForView(nextView);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    function handlePopState() {
      setView(getViewFromPath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    setLoadingReports(true);
    setReportsError(null);

    const reportsQuery = query(
      collection(db, 'reports'),
      orderBy('createdAt', 'desc'),
      limit(200),
    );

    const unsubscribe = onSnapshot(
      reportsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) =>
          parseReportDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
        );
        setReports(items);
        setLoadingReports(false);
        setReportsError(null);
      },
      (error) => {
        const message = error instanceof Error ? error.message : String(error);
        if (
          message.includes('Missing or insufficient permissions') ||
          message.includes('PERMISSION_DENIED')
        ) {
          handleFirestoreError(error, OperationType.LIST, 'reports');
        }
        setLoadingReports(false);
        setReportsError('Unable to load campus reports right now.');
      },
    );

    return () => unsubscribe();
  }, [subscribeNonce]);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      {/* Top Bar: single-row 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('board')}
            className="text-left text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-emerald-800"
          >
            FixIt Campus
          </button>

          <nav
            aria-label="Primary"
            className="flex items-center gap-5 text-sm font-medium text-slate-600 sm:gap-6"
          >
            <button
              type="button"
              onClick={() => navigate('board')}
              className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                view === 'board'
                  ? 'font-semibold text-slate-900 underline decoration-emerald-700 decoration-2 underline-offset-8'
                  : ''
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                view === 'admin'
                  ? 'font-semibold text-slate-900 underline decoration-emerald-700 decoration-2 underline-offset-8'
                  : ''
              }`}
            >
              Staff Admin
            </button>
          </nav>

          <div className="hidden shrink-0 sm:flex">
            <button
              type="button"
              onClick={() => navigate('report')}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition hover:bg-emerald-800"
            >
              Report an Issue
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
        <ErrorBoundary onReset={() => navigate('board')}>
          {view === 'board' && (
            <PublicBoard
              reports={reports}
              loading={loadingReports}
              error={reportsError}
              onRetry={() => setSubscribeNonce((n) => n + 1)}
              onOpenReport={() => navigate('report')}
            />
          )}

          {view === 'report' && (
            <ReportIssueView onBackToBoard={() => navigate('board')} />
          )}

          {view === 'admin' && (
            <AdminView
              reports={reports}
              loadingReports={loadingReports}
              reportsError={reportsError}
              onRetryReports={() => setSubscribeNonce((n) => n + 1)}
              adminToken={adminToken}
              onSetAdminToken={setAdminToken}
              onBackToBoard={() => navigate('board')}
            />
          )}
        </ErrorBoundary>
      </main>

      {/* Mobile thumb-zone primary CTA on board view (compact <= 10% viewport height) */}
      {view === 'board' && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 p-3 backdrop-blur-sm sm:hidden">
          <button
            type="button"
            onClick={() => navigate('report')}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-base font-semibold text-white active:scale-[0.99]"
          >
            <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Report an Issue</span>
          </button>
        </div>
      )}
    </div>
  );
}
