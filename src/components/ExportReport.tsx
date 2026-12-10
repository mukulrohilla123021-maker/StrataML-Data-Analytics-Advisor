import { Download, FileCode2, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import type { GeminiAnalysisResult, NavSectionId, ParsedDatasetState } from '../types/analytics';
import {
  downloadAiRecommendationsJson,
  downloadOriginalDataset,
  downloadProfilingReportCsv,
  downloadProfilingReportJson,
  generateCompletePdfReport,
} from '../utils/exportReport';

interface ExportReportProps {
  dataset: ParsedDatasetState | null;
  analysis: GeminiAnalysisResult | null;
  onNavigate: (section: NavSectionId) => void;
  onReset: () => void;
}

export function ExportReport({
  dataset,
  analysis,
  onNavigate,
  onReset,
}: ExportReportProps) {
  if (!dataset) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Nothing Ready to Export Yet
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload and profile a CSV or Excel dataset first to generate PDF reports, profiling tables, and AI recommendation exports.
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

  const { profile } = dataset;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Export Analysis Report &amp; Artifacts
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Download executive PDF reports, machine-readable profiling summaries, AI recommendations, or the untouched original dataset.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onReset();
              onNavigate('upload');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Another Dataset</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
          Active Dataset: <span className="font-medium text-slate-900">{profile.fileName}</span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono tabular-nums">{profile.rowCount} rows × {profile.columnCount} cols</span>
          <span aria-hidden="true"> · </span>
          <span>{analysis ? 'AI Analysis Included' : 'Profiling Only (Run AI Analysis to include ML sections)'}</span>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 1. Complete PDF Report */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-blue-700">
              <FileText className="h-5 w-5" />
              <span className="text-xs font-semibold">Recommended Deliverable</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Complete PDF Analysis Report
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Multi-page formatted PDF containing dataset metadata, automatic column profiling, data quality findings, preprocessing plan, analytical objectives, algorithm rankings, statistical techniques, business applications, and modeling limitations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => generateCompletePdfReport(profile, analysis)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Download Complete PDF Report</span>
          </button>
        </div>

        {/* 2. Export AI Recommendations JSON */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-slate-700">
              <FileCode2 className="h-5 w-5" />
              <span className="text-xs font-semibold">Structured AI Output</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Export AI Recommendations (JSON)
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Exports the validated Gemini API output—objectives, algorithm rankings, alternative comparisons, statistical methods, and business insights—for downstream engineering workflows.
            </p>
          </div>
          <button
            type="button"
            disabled={!analysis}
            onClick={() => analysis && downloadAiRecommendationsJson(profile, analysis)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>
              {analysis ? 'Download AI Recommendations (.json)' : 'Run AI Analysis First'}
            </span>
          </button>
        </div>

        {/* 3. Dataset Profiling Reports */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-slate-700">
              <FileSpreadsheet className="h-5 w-5" />
              <span className="text-xs font-semibold">Schema &amp; Quality Metrics</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Dataset Profiling Reports
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Download the complete column-level profiling matrix (types, missingness, uniqueness, descriptive stats, outliers) as CSV or full JSON.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => downloadProfilingReportCsv(profile)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Profiling CSV</span>
            </button>
            <button
              type="button"
              onClick={() => downloadProfilingReportJson(profile)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Profiling JSON</span>
            </button>
          </div>
        </div>

        {/* 4. Download Original Dataset */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-slate-700">
              <Download className="h-5 w-5" />
              <span className="text-xs font-semibold">Untouched Source File</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Download Original Dataset
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Retrieves your exact uploaded file ({profile.fileName}) preserved intact without any automatic overwrites or destructive transformations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadOriginalDataset(dataset)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Download {profile.fileName}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
