import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { ArrowLeft, Lock, LogOut } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { STATUSES, type CampusReport, type ReportStatus } from '../types/report';
import { ReportCard } from './ReportCard';

interface AdminViewProps {
  reports: CampusReport[];
  loadingReports: boolean;
  reportsError: string | null;
  onRetryReports: () => void;
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onBackToBoard: () => void;
}

export function AdminView({
  reports,
  loadingReports,
  reportsError,
  onRetryReports,
  adminToken,
  onSetAdminToken,
  onBackToBoard,
}: AdminViewProps) {
  const [verifying, setVerifying] = useState(Boolean(adminToken));
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  useEffect(() => {
    if (!adminToken) {
      setVerifying(false);
      return;
    }

    let cancelled = false;
    async function verifySession() {
      try {
        const res = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (!res.ok && !cancelled) {
          onSetAdminToken(null);
        }
      } catch {
        // Keep token on transient network error
      } finally {
        if (!cancelled) {
          setVerifying(false);
        }
      }
    }
    void verifySession();
    return () => {
      cancelled = true;
    };
  }, [adminToken, onSetAdminToken]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setLoggingIn(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as {
        authenticated?: boolean;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.authenticated || !data.token) {
        throw new Error(data.error || 'Incorrect password.');
      }

      onSetAdminToken(data.token);
      setPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not verify staff password right now.',
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleStatusChange(reportId: string, newStatus: ReportStatus) {
    if (!adminToken) return;
    setSavingId(reportId);
    setUpdateError(null);

    try {
      const verifyRes = await fetch('/api/admin/verify', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!verifyRes.ok) {
        onSetAdminToken(null);
        return;
      }

      await updateDoc(doc(db, 'reports', reportId), { status: newStatus });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('Missing or insufficient permissions') ||
        msg.includes('PERMISSION_DENIED')
      ) {
        handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
      }
      setUpdateError(
        'Could not update the report status right now. Please try again.',
      );
    } finally {
      setSavingId(null);
    }
  }

  const filteredReports = useMemo(() => {
    if (statusFilter === 'All') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToBoard}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Board</span>
        </button>

        {adminToken && !verifying && (
          <button
            type="button"
            onClick={() => onSetAdminToken(null)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        )}
      </div>

      {verifying ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-medium text-slate-600">
          Checking staff session...
        </div>
      ) : !adminToken ? (
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Staff Admin
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Enter the staff password to update issue statuses on the campus
            board.
          </p>

          <form onSubmit={(e) => void handleLogin(e)} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-semibold text-slate-900"
              >
                Staff Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter staff password"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-900"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="flex min-h-[50px] w-full items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-base font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {loggingIn ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Manage Issue Statuses
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Tap Reported, In Progress, or Fixed on any report card to update
                the public board.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(['All', ...STATUSES] as const).map((tab) => {
                const active = statusFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          {updateError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900"
            >
              {updateError}
            </div>
          )}

          {loadingReports ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-medium text-slate-600">
              Loading campus reports...
            </div>
          ) : reportsError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-7 text-center">
              <p className="text-base font-semibold text-red-900">
                {reportsError}
              </p>
              <button
                type="button"
                onClick={onRetryReports}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
              >
                Try Again
              </button>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <h2 className="text-lg font-bold text-slate-900">
                No reports in this view
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {statusFilter === 'All'
                  ? 'Student-submitted issues will appear here once reported.'
                  : `There are currently no reports marked "${statusFilter}".`}
              </p>
              {statusFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('All')}
                  className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Show All Reports
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredReports.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  adminControls={{
                    isSaving: savingId === report.id,
                    onStatusChange: (id, status) =>
                      void handleStatusChange(id, status),
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
