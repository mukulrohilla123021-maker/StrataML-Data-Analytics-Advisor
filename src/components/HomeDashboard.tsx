import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  Loader2,
  PlugZap,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  DatasetProfile,
  GeminiAnalysisResult,
  GeminiConnectionStatus,
  GeminiTestResult,
  NavSectionId,
  SessionComparisonEntry,
} from '../types/analytics';
import { formatBytes } from '../utils/profiler';

interface HomeDashboardProps {
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  connectionStatus: GeminiConnectionStatus;
  connectionTestResult: GeminiTestResult | null;
  isTestingConnection: boolean;
  sessionHistory: SessionComparisonEntry[];
  onTestConnection: () => void;
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

function ConnectionBanner({
  status,
  testResult,
  isTesting,
  onTest,
}: {
  status: GeminiConnectionStatus;
  testResult: GeminiTestResult | null;
  isTesting: boolean;
  onTest: () => void;
}) {
  const labelMap: Record<GeminiConnectionStatus, string> = {
    untested: 'Not Tested Yet',
    analysing: 'Analysing / Request In Progress',
    connected: 'Connected (Verified Live)',
    failed: 'Connection Failed',
    quota_exceeded: 'Quota Exceeded',
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900">Gemini API Connectivity Status:</span>
          {status === 'connected' && (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {labelMap[status]}
            </span>
          )}
          {status === 'analysing' && (
            <span className="inline-flex items-center gap-1 font-medium text-blue-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {labelMap[status]}
            </span>
          )}
          {status === 'quota_exceeded' && (
            <span className="inline-flex items-center gap-1 font-medium text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {labelMap[status]}
            </span>
          )}
          {status === 'failed' && (
            <span className="inline-flex items-center gap-1 font-medium text-red-700">
              <AlertCircle className="h-3.5 w-3.5" />
              {labelMap[status]}
            </span>
          )}
          {status === 'untested' && (
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <PlugZap className="h-3.5 w-3.5" />
              {labelMap[status]}
            </span>
          )}
        </div>

        {testResult ? (
          <div className="text-xs text-slate-600 leading-relaxed">
            {testResult.error ? (
              <span className="text-red-700">{testResult.error}</span>
            ) : (
              <span>
                <span className="font-mono text-slate-800">{testResult.modelUsed}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{testResult.latencyMs}ms</span>
                <span aria-hidden="true"> · </span>
                <span>"{testResult.responseText}"</span>
              </span>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Click "Test Gemini Connection" to verify live server-side API credentials and response latency before running dataset analysis.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onTest}
        disabled={isTesting}
        className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
      >
        {isTesting ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Testing Gemini API...</span>
          </>
        ) : (
          <>
            <PlugZap className="h-3.5 w-3.5" />
            <span>Test Gemini Connection</span>
          </>
        )}
      </button>
    </section>
  );
}

export function HomeDashboard({
  profile,
  analysis,
  isAnalyzing,
  connectionStatus,
  connectionTestResult,
  isTestingConnection,
  sessionHistory,
  onTestConnection,
  onNavigate,
  onRunAnalysis,
}: HomeDashboardProps) {
  if (!profile) {
    return (
      <div className="space-y-6">
        <ConnectionBanner
          status={connectionStatus}
          testResult={connectionTestResult}
          isTesting={isTestingConnection}
          onTest={onTestConnection}
        />

        <section className="bg-white border border-slate-200 rounded-xl p-8 lg:p-10">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-medium text-blue-700">
              AI-Powered Data Analytics &amp; Modeling Advisor
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900">
              Turn raw CSV and Excel spreadsheets into vetted machine learning and statistical strategies.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Upload any structured dataset to run server-backed column profiling, detect missing values, class imbalance, data leakage, and IQR outliers, and use Gemini AI to recommend ranked machine learning models, statistical tests, and management insights tailored to your schema.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                <span>Upload CSV or Excel Dataset</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <span>Load Sample Benchmark Datasets</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01. Dataset Ingestion',
              title: 'CSV & Multi-Sheet Excel',
              desc: 'Drag-and-drop .csv, .xlsx, or .xls files with backend profiling, sheet switching, and 20-row table preview.',
            },
            {
              step: '02. Automatic Profiling',
              title: 'Schema, Imbalance & Leakage',
              desc: 'Infers 6 data types, computes descriptive statistics, flags duplicates, IQR outliers, class imbalance, and leakage.',
            },
            {
              step: '03. Dynamic AI Advisory',
              title: 'Tailored ML & Statistics',
              desc: 'Gemini dynamically identifies objectives, targets, ranked algorithms with transparent suitability scores, and stats.',
            },
            {
              step: '04. Executive Deliverables',
              title: 'PDF & Data Exports',
              desc: 'Download complete multi-page PDF advisory reports, profiling tables, AI JSON specs, or a cleaned dataset copy.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <div className="text-xs font-mono text-slate-500">{item.step}</div>
              <h2 className="font-display text-base font-semibold text-slate-900">{item.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  const topAlgorithm = analysis
    ? [...analysis.algorithmRecommendations].sort((a, b) => a.ranking - b.ranking)[0]
    : null;

  return (
    <div className="space-y-6">
      <ConnectionBanner
        status={connectionStatus}
        testResult={connectionTestResult}
        isTesting={isTestingConnection}
        onTest={onTestConnection}
      />

      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs text-slate-500">
              <span>{profile.fileName}</span>
              <span aria-hidden="true"> · </span>
              <span>{formatBytes(profile.fileSizeBytes)}</span>
              <span aria-hidden="true"> · </span>
              <span>Sheet: {profile.activeSheet}</span>
              {analysis && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-blue-700 font-medium">{analysis.datasetDomain}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono">{analysis.modelUsed}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {analysis
                ? `Advisory Overview: ${analysis.datasetDomain}`
                : 'Dataset Profiled & Ready for Gemini AI Advisory'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {analysis
                ? analysis.executiveSummary
                : 'Automatic column profiling, class imbalance, leakage diagnostics, and correlation calculations are complete. Trigger Gemini AI Analysis to generate dataset-specific analytical objectives, dynamic ML algorithm rankings, statistical methods, and business insights.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!analysis && (
              <button
                type="button"
                onClick={onRunAnalysis}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isAnalyzing ? 'Analysing Dataset...' : 'Generate AI Recommendations'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              <span>Switch Dataset</span>
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Dataset Dimensions</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {profile.rowCount.toLocaleString()} × {profile.columnCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.numericalCount} numeric · {profile.categoricalCount} categorical · {profile.temporalCount} date
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Data Quality Index</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {profile.qualityScore.overallScore} / 100
          </div>
          <div
            className={`mt-1 text-xs font-medium ${
              profile.qualityScore.overallScore >= 85
                ? 'text-emerald-700'
                : profile.qualityScore.overallScore >= 70
                  ? 'text-amber-700'
                  : 'text-red-700'
            }`}
          >
            {profile.qualityScore.ratingLabel} · {profile.qualityIssues.length} issue(s) · {profile.leakageSignals.length} leakage signal(s)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Missing &amp; Duplicate Rate</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {profile.overallMissingPercentage}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.totalMissingCells} missing cells · {profile.duplicateRowCount} duplicate rows
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Top AI Recommendation</div>
          <div className="mt-1.5 font-display text-lg font-semibold text-slate-900 truncate">
            {topAlgorithm ? topAlgorithm.algorithmName : 'Pending AI Analysis'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums truncate">
            {topAlgorithm
              ? `Fit Score ${topAlgorithm.suitabilityScore}/100 · ${topAlgorithm.analyticalObjective}`
              : 'Run AI Analysis to rank algorithms'}
          </div>
        </div>
      </section>

      {sessionHistory.length >= 2 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Cross-Dataset Comparative Summary ({sessionHistory.length} Datasets Analyzed)
            </h2>
            <p className="text-xs text-slate-500">
              Demonstrates how Gemini dynamically adapts analytical objectives and top-ranked algorithms across different uploaded datasets.
            </p>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <th className="px-3 py-2">Dataset</th>
                  <th className="px-3 py-2">Detected Domain</th>
                  <th className="px-3 py-2 text-right">Shape</th>
                  <th className="px-3 py-2">Primary Objective</th>
                  <th className="px-3 py-2">Top Algorithm</th>
                  <th className="px-3 py-2 text-right">Fit Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessionHistory.map((item, idx) => (
                  <tr key={`${item.fileName}-${idx}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-900">{item.fileName}</td>
                    <td className="px-3 py-2 text-slate-700">{item.domain}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                      {item.rowCount} × {item.columnCount}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{item.primaryObjective}</td>
                    <td className="px-3 py-2 font-medium text-blue-700">{item.topAlgorithm}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                      {item.topSuitabilityScore}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          {
            id: 'preview' as NavSectionId,
            icon: FileSpreadsheet,
            title: 'Dataset Preview',
            meta: `First 20 of ${profile.rowCount.toLocaleString()} rows`,
            desc: 'Inspect raw records, column headers, and inferred column types in tabular view.',
          },
          {
            id: 'profiling' as NavSectionId,
            icon: BarChart3,
            title: 'Automatic Data Profiling',
            meta: `${profile.columnCount} columns · ${profile.targetCandidates.length} target candidate(s)`,
            desc: 'Explore variable distributions, class imbalance, leakage signals, missingness charts, and correlations.',
          },
          {
            id: 'quality' as NavSectionId,
            icon: ShieldAlert,
            title: 'Quality & Preprocessing',
            meta: `${profile.qualityIssues.length} findings · 9-point checklist`,
            desc: 'Review anomalies, imputation/encoding guidance, and download a non-destructive cleaned copy.',
          },
          {
            id: 'recommendations' as NavSectionId,
            icon: Layers,
            title: 'ML Algorithm Rankings',
            meta: analysis ? `${analysis.algorithmRecommendations.length} models ranked` : 'Requires AI run',
            desc: 'Compare dynamically recommended algorithms, 4-factor suitability scores, evaluation metrics, and trade-offs.',
          },
          {
            id: 'best-algorithm' as NavSectionId,
            icon: CheckCircle2,
            title: 'Best Algorithm Selection',
            meta: analysis ? `${analysis.bestAlgorithmSelections.length} objective winner(s)` : 'Requires AI run',
            desc: 'Examine objective winners, alternative trade-offs, evaluation metrics, and assumptions.',
          },
          {
            id: 'export' as NavSectionId,
            icon: Sparkles,
            title: 'PDF & Report Exports',
            meta: 'PDF · JSON · CSV · Original',
            desc: 'Generate a complete multi-page executive PDF report or export machine-readable schemas.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.id)}
              className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 hover:bg-slate-50/60 transition-colors group"
            >
              <div className="flex items-center justify-between gap-2">
                <Icon className="h-4 w-4 text-slate-600" />
                <span className="text-xs font-mono text-slate-500 tabular-nums">{card.meta}</span>
              </div>
              <h2 className="mt-3 font-display text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                {card.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{card.desc}</p>
            </button>
          );
        })}
      </section>
    </div>
  );
}
