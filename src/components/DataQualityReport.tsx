import { useMemo, useState } from 'react';
import { CheckCircle2, Download, ShieldAlert, Upload } from 'lucide-react';
import type { NavSectionId, ParsedDatasetState } from '../types/analytics';
import { buildCleanedDatasetCopy } from '../utils/profiler';
import { downloadCleanedCsv } from '../utils/exportReport';

interface DataQualityReportProps {
  dataset: ParsedDatasetState | null;
  onNavigate: (section: NavSectionId) => void;
}

export function DataQualityReport({ dataset, onNavigate }: DataQualityReportProps) {
  const [showCleanPreview, setShowCleanPreview] = useState(false);

  const cleanedResult = useMemo(() => {
    if (!dataset || !showCleanPreview) return null;
    return buildCleanedDatasetCopy(dataset.rawRows, dataset.profile);
  }, [dataset, showCleanPreview]);

  if (!dataset) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">No Quality Report Available</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload a CSV or Excel dataset to audit completeness, duplicates, outliers, inconsistent formats, and recommended preprocessing steps.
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
  const { qualityScore } = profile;

  return (
    <div className="space-y-6">
      {/* Transparent Quality Score Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Data Quality Audit &amp; Preprocessing Plan
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Weighted assessment across completeness (35%), uniqueness (25%), consistency (20%), and structural validity (20%). Original uploaded data is never modified without permission.
            </p>
          </div>
          <div className="text-left md:text-right shrink-0">
            <div className="text-xs text-slate-500">Overall Dataset Quality</div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {qualityScore.overallScore} / 100
              <span className="ml-2 text-sm font-sans font-semibold text-slate-600">
                ({qualityScore.ratingLabel})
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-200">
          {[
            { label: 'Completeness (35%)', score: qualityScore.completenessScore, note: `${profile.overallMissingPercentage}% missing cells` },
            { label: 'Uniqueness (25%)', score: qualityScore.uniquenessScore, note: `${profile.duplicateRowCount} duplicate rows` },
            { label: 'Consistency (20%)', score: qualityScore.consistencyScore, note: `${profile.inconsistentColumns.length} inconsistent column(s)` },
            { label: 'Validity (20%)', score: qualityScore.validityScore, note: `${profile.columnsWithOutliers.length} outlier col(s) · ${profile.constantColumns.length} constant` },
          ].map((dim) => (
            <div key={dim.label} className="space-y-1">
              <div className="text-xs text-slate-500">{dim.label}</div>
              <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {dim.score}%
              </div>
              <div className="text-xs text-slate-500">{dim.note}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Detected Issues Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Detected Data Quality Findings ({profile.qualityIssues.length})
          </h2>
          <p className="text-xs text-slate-500">
            Covers missing values, duplicate records, IQR outliers, constant zero-variance columns, and inconsistent formatting.
          </p>
        </div>

        {profile.qualityIssues.length === 0 ? (
          <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>No data quality issues detected across all columns.</span>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <th className="px-3 py-2.5">Severity</th>
                  <th className="px-3 py-2.5">Column</th>
                  <th className="px-3 py-2.5">Finding</th>
                  <th className="px-3 py-2.5 text-right">Affected</th>
                  <th className="px-3 py-2.5">Diagnostic Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profile.qualityIssues.map((issue) => (
                  <tr key={issue.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">
                      <span
                        className={
                          issue.severity === 'critical'
                            ? 'text-red-700'
                            : issue.severity === 'warning'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }
                      >
                        {issue.severity === 'critical'
                          ? 'Critical'
                          : issue.severity === 'warning'
                            ? 'Warning'
                            : 'Info'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-900 whitespace-nowrap">
                      {issue.column}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800 font-medium">{issue.summary}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {issue.affectedCount} ({issue.affectedPercentage}%)
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{issue.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 9-Category Preprocessing Plan */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recommended Preprocessing Techniques &amp; Rationale
            </h2>
            <p className="text-xs text-slate-500">
              Mapped directly to affected columns with explanations of why each step is required before modeling.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCleanPreview((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-blue-700" />
            <span>
              {showCleanPreview
                ? 'Hide Cleaned Copy Preview'
                : 'Generate Non-Destructive Cleaned Copy'}
            </span>
          </button>
        </div>

        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
          {profile.preprocessingPlan.map((step) => (
            <div key={step.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  {step.technique}
                </h3>
                <div className="text-xs text-slate-500">
                  <span
                    className={
                      step.applicable
                        ? step.priority === 'high'
                          ? 'font-medium text-red-700'
                          : 'font-medium text-amber-700'
                        : 'text-slate-400'
                    }
                  >
                    {step.applicable ? `Recommended (${step.priority} priority)` : 'Optional / Not triggered'}
                  </span>
                </div>
              </div>

              {step.targetColumns.length > 0 && (
                <div className="text-xs font-mono text-slate-600">
                  Target columns: {step.targetColumns.join(', ')}
                </div>
              )}

              <p className="text-xs text-slate-800 leading-relaxed">
                <strong className="font-semibold">Action:</strong> {step.recommendedAction}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                <strong className="font-semibold text-slate-700">Why necessary:</strong> {step.rationale}
              </p>
              <p className="text-xs text-slate-500">
                Caution: {step.cautionNote}
              </p>
            </div>
          ))}
        </div>

        {showCleanPreview && cleanedResult && (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Non-Destructive Cleaned Dataset Copy Ready
                </h3>
                <p className="text-xs text-slate-600">
                  Your original file ({profile.fileName}) remains completely untouched. Summary of safe copy transforms:
                  {' '}
                  <span className="font-mono tabular-nums">
                    {cleanedResult.summary.removedDuplicates} duplicate(s) removed ·{' '}
                    {cleanedResult.summary.removedConstantColumns.length} constant col(s) dropped ·{' '}
                    {cleanedResult.summary.imputedCells} cell(s) imputed ·{' '}
                    {cleanedResult.summary.standardizedStrings} string(s) trimmed
                  </span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadCleanedCsv(
                    cleanedResult.cleanedRows,
                    cleanedResult.retainedHeaders,
                    profile.fileName
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Cleaned Copy (.csv)</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
