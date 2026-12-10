import { AlertCircle, Loader2, Sparkles, Upload } from 'lucide-react';
import type { DatasetProfile, NavSectionId } from '../types/analytics';

interface AIEmptyOrLoadingProps {
  profile: DatasetProfile | null;
  isAnalyzing: boolean;
  error: string | null;
  sectionTitle: string;
  sectionDescription: string;
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

export function AIEmptyOrLoading({
  profile,
  isAnalyzing,
  error,
  sectionTitle,
  sectionDescription,
  onNavigate,
  onRunAnalysis,
}: AIEmptyOrLoadingProps) {
  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">{sectionTitle}</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload a CSV or Excel dataset first so StrataML can profile your schema before running Gemini AI analysis.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
        >
          <Upload className="h-4 w-4" />
          <span>Upload Dataset</span>
        </button>
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex items-center gap-3">
          <Loader2 className="h-5 w-5 text-blue-700 animate-spin shrink-0" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Gemini AI is analyzing {profile.fileName}...
            </h2>
            <p className="text-xs text-slate-500">
              Evaluating {profile.rowCount} rows × {profile.columnCount} columns, quality diagnostics, and statistical correlations.
            </p>
          </div>
        </div>
        <div className="space-y-3">
          <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
      {error && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Analysis Error:</strong> {error}
          </div>
        </div>
      )}
      <div className="max-w-xl space-y-2">
        <h2 className="font-display text-lg font-semibold text-slate-900">{sectionTitle}</h2>
        <p className="text-sm text-slate-600 leading-relaxed">{sectionDescription}</p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onRunAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            <span>Run Gemini AI Analysis for {profile.fileName}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
