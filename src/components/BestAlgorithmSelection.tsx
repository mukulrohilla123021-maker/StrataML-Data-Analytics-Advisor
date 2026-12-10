import { AlertTriangle } from 'lucide-react';
import type { DatasetProfile, GeminiAnalysisResult, NavSectionId } from '../types/analytics';
import { AIEmptyOrLoading } from './AIEmptyOrLoading';

interface BestAlgorithmSelectionProps {
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  error: string | null;
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

export function BestAlgorithmSelection({
  profile,
  analysis,
  isAnalyzing,
  error,
  onNavigate,
  onRunAnalysis,
}: BestAlgorithmSelectionProps) {
  if (!profile || !analysis) {
    return (
      <AIEmptyOrLoading
        profile={profile}
        isAnalyzing={isAnalyzing}
        error={error}
        sectionTitle="Best Algorithm Selection & Evaluation Strategy"
        sectionDescription="Run Gemini AI Analysis to select the top candidate algorithm per analytical objective, compare trade-offs against alternatives, and review recommended evaluation metrics."
        onNavigate={onNavigate}
        onRunAnalysis={onRunAnalysis}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Epistemological Distinction Banner */}
      <section className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold text-amber-950">
            AI-Based Recommendation vs. Experimentally Verified Model
          </h2>
          <p className="text-xs text-amber-900 leading-relaxed">
            Selections below are AI-informed pre-modeling hypotheses derived from dataset schema, sample counts, missingness, and feature distributions. They do not represent trained models or verified test-set accuracy. Always run cross-validation and holdout testing across the shortlisted alternatives before production deployment.
          </p>
        </div>
      </section>

      <section className="space-y-6">
        {analysis.bestAlgorithmSelections.map((sel, idx) => (
          <article
            key={`${sel.analyticalObjective}-${idx}`}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <div className="text-xs text-slate-500">Objective {idx + 1}</div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {sel.analyticalObjective}
                </h2>
              </div>
              <div className="text-left md:text-right">
                <div className="text-xs text-slate-500">Selected Primary Candidate</div>
                <div className="font-display text-base font-bold text-blue-700">
                  {sel.selectedAlgorithm}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-900">
                Justification for Selection
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">{sel.whyRecommended}</p>
            </div>

            {/* Alternatives comparison table */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Comparison with Alternative Algorithms
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                      <th className="px-3 py-2.5">Alternative</th>
                      <th className="px-3 py-2.5">Comparison vs. {sel.selectedAlgorithm}</th>
                      <th className="px-3 py-2.5">Relative Trade-off</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sel.alternativesCompared.map((alt) => (
                      <tr key={alt.algorithmName} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {alt.algorithmName}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{alt.comparisonSummary}</td>
                        <td className="px-3 py-2.5 text-slate-600">{alt.relativeTradeoff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2">
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-emerald-800">Strengths</h3>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {sel.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-amber-800">Weaknesses</h3>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {sel.weaknesses.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-900">
                  Recommended Evaluation Metrics
                </h3>
                <ul className="space-y-1 text-xs font-mono text-slate-700 list-disc pl-4">
                  {sel.evaluationMetrics.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
              <div>
                <span className="font-semibold text-slate-900">Assumptions &amp; Limitations: </span>
                <span className="text-slate-600">
                  {sel.assumptionsAndLimitations.join(' · ')}
                </span>
              </div>
              <div className="text-slate-500">
                Verification Note: {sel.verificationDisclaimer}
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
