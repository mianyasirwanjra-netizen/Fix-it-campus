import { useState, type ChangeEvent, type FormEvent } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ArrowLeft, Camera, CheckCircle2, ImagePlus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressImageToDataUrl } from '../lib/imageUtils';
import {
  CATEGORIES,
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  LOCATIONS,
  URGENCIES,
  type CampusLocation,
  type ReportCategory,
  type ReportUrgency,
} from '../types/report';

interface ReportIssueViewProps {
  onBackToBoard: () => void;
}

type Step = 'details' | 'review' | 'submitted';

export function ReportIssueView({ onBackToBoard }: ReportIssueViewProps) {
  const [step, setStep] = useState<Step>('details');

  // Step 1 inputs
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [location, setLocation] = useState<CampusLocation | ''>('');
  const [description, setDescription] = useState('');
  const [detailsError, setDetailsError] = useState<string | null>(null);

  // Step 2 (AI suggestion or manual selection)
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNotice, setAiNotice] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);

  const [category, setCategory] = useState<ReportCategory>('Other');
  const [urgency, setUrgency] = useState<ReportUrgency>('Medium');

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setPhotoError(null);
    setPhotoProcessing(true);

    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setPhotoDataUrl(null);
      setPhotoError(
        err instanceof Error
          ? err.message
          : 'Photo upload failed. You can try another photo or continue manually without one.',
      );
    } finally {
      setPhotoProcessing(false);
      event.target.value = '';
    }
  }

  async function handleAnalyzeAndContinue(event: FormEvent) {
    event.preventDefault();
    setDetailsError(null);

    if (!location) {
      setDetailsError('Please select a campus location.');
      return;
    }

    const trimmed = description.trim();
    if (trimmed.length < DESCRIPTION_MIN_LENGTH) {
      setDetailsError(
        `Please enter a short description (at least ${DESCRIPTION_MIN_LENGTH} characters).`,
      );
      return;
    }

    setAnalyzing(true);
    setAiNotice(null);
    setSubmitError(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          location,
          description: trimmed,
          photoDataUrl,
        }),
      });

      const data = (await res.json()) as {
        category?: ReportCategory;
        urgency?: ReportUrgency;
        error?: string;
      };

      if (!res.ok || !data.category || !data.urgency) {
        throw new Error(
          data.error ||
            "AI analysis couldn't complete right now. Please pick a category and urgency manually below.",
        );
      }

      setCategory(data.category);
      setUrgency(data.urgency);
      setAiNotice({
        type: 'success',
        text: 'Gemini analyzed your report and suggested the category and urgency below. You can accept or change them before submitting.',
      });
    } catch (err) {
      setCategory('Other');
      setUrgency('Medium');
      setAiNotice({
        type: 'warning',
        text:
          err instanceof Error && err.name !== 'AbortError'
            ? err.message
            : 'AI analysis took too long or is unavailable right now. Please select the category and urgency manually below.',
      });
    } finally {
      window.clearTimeout(timeoutId);
      setAnalyzing(false);
      setStep('review');
    }
  }

  async function handleSubmitReport(event: FormEvent) {
    event.preventDefault();
    if (!location) return;

    setSubmitting(true);
    setSubmitError(null);

    const trimmed = description.trim();
    const payload: Record<string, unknown> = {
      location,
      description: trimmed,
      category,
      urgency,
      status: 'Reported',
      createdAt: serverTimestamp(),
    };

    if (photoDataUrl) {
      payload.photoDataUrl = photoDataUrl;
    }

    try {
      await addDoc(collection(db, 'reports'), payload);
      setStep('submitted');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('Missing or insufficient permissions') ||
        msg.includes('PERMISSION_DENIED')
      ) {
        handleFirestoreError(err, OperationType.CREATE, 'reports');
      }
      setSubmitError(
        'We could not save your report right now. Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setStep('details');
    setPhotoDataUrl(null);
    setPhotoError(null);
    setLocation('');
    setDescription('');
    setDetailsError(null);
    setAiNotice(null);
    setCategory('Other');
    setUrgency('Medium');
    setSubmitError(null);
  }

  return (
    <div className="mx-auto max-w-2xl pb-10">
      <div className="mb-5">
        <button
          type="button"
          onClick={onBackToBoard}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Board</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-8">
        {step === 'details' && (
          <form onSubmit={(e) => void handleAnalyzeAndContinue(e)} className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                Step 1 of 2
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Report a Campus Issue
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Add a photo, pick the campus location, and describe the issue.
              </p>
            </div>

            {/* 1. Photo Upload */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-900">
                1. Photo of the issue
              </label>

              {photoDataUrl ? (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <img
                      src={photoDataUrl}
                      alt="Preview of uploaded campus issue"
                      className="max-h-72 w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100">
                      <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Replace Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handlePhotoChange(e)}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl(null);
                        setPhotoError(null);
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex min-h-[148px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-emerald-700 hover:bg-emerald-50/40">
                  <ImagePlus
                    className="h-7 w-7 text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="text-base font-semibold text-slate-900">
                    {photoProcessing
                      ? 'Preparing photo...'
                      : 'Tap to take or upload a photo'}
                  </span>
                  <span className="text-xs text-slate-500">
                    JPG, PNG, or WebP (optional if upload fails)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={photoProcessing}
                    onChange={(e) => void handlePhotoChange(e)}
                    className="sr-only"
                  />
                </label>
              )}

              {photoError && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm font-medium text-amber-900"
                >
                  {photoError}
                </div>
              )}
            </div>

            {/* 2. Location Dropdown */}
            <div>
              <label
                htmlFor="issue-location"
                className="mb-2 block text-sm font-semibold text-slate-900"
              >
                2. Campus Location
              </label>
              <select
                id="issue-location"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value as CampusLocation)}
                className="min-h-[50px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="" disabled>
                  Select a location...
                </option>
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Description */}
            <div>
              <label
                htmlFor="issue-description"
                className="mb-2 block text-sm font-semibold text-slate-900"
              >
                3. Short Description
              </label>
              <textarea
                id="issue-description"
                required
                rows={4}
                maxLength={DESCRIPTION_MAX_LENGTH}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Example: Ceiling fan sparking in Academic Block Room 204."
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
              />
              <p className="mt-1.5 text-right font-mono text-xs tabular-nums text-slate-500">
                {description.length}/{DESCRIPTION_MAX_LENGTH}
              </p>
            </div>

            {detailsError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-900"
              >
                {detailsError}
              </div>
            )}

            <button
              type="submit"
              disabled={analyzing || photoProcessing}
              className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-emerald-700 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {analyzing ? 'Analyzing with Gemini...' : 'Continue'}
            </button>
          </form>
        )}

        {step === 'review' && (
          <form onSubmit={(e) => void handleSubmitReport(e)} className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                Step 2 of 2
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Confirm Category & Urgency
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Accept the suggested tags or adjust them before posting.
              </p>
            </div>

            {aiNotice && (
              <div
                role="status"
                className={`rounded-xl border p-4 text-sm font-medium leading-relaxed ${
                  aiNotice.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {aiNotice.text}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-semibold text-slate-500">{location}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-800">
                {description.trim()}
              </p>
            </div>

            {/* Category */}
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-900">
                Category
              </span>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        selected
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Urgency */}
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-900">
                Urgency
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {URGENCIES.map((urg) => {
                  const selected = urgency === urg;
                  return (
                    <button
                      key={urg}
                      type="button"
                      onClick={() => setUrgency(urg)}
                      className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {urg}
                    </button>
                  );
                })}
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-900"
              >
                {submitError}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('details')}
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60"
              >
                Edit Details
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {submitting ? 'Submitting Report...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}

        {step === 'submitted' && (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              Report Submitted
            </h1>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-slate-600">
              Your issue is now on the COMSATS Lahore public board with status{' '}
              <span className="font-semibold text-slate-900">Reported</span>.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onBackToBoard}
                className="inline-flex min-h-[50px] items-center justify-center rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white transition hover:bg-emerald-800"
              >
                View Public Board
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[50px] items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                Report Another Issue
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
