import type { DatasetProfile, GeminiAnalysisResult, NavSectionId } from '../types/analytics';
import { AIEmptyOrLoading } from './AIEmptyOrLoading';

interface StatisticalTechniquesProps {
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  error: string | null;
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

export function StatisticalTechniques({
  profile,
  analysis,
  isAnalyzing,
  error,
  onNavigate,
  onRunAnalysis,
}: StatisticalTechniquesProps) {
  if (!profile) {
    return (
      <AIEmptyOrLoading
        profile={profile}
        isAnalyzing={isAnalyzing}
        error={error}
        sectionTitle="Statistical & Analytical Techniques"
        sectionDescription="Upload a CSV or Excel dataset to compute descriptive statistics, Pearson correlations, and AI-recommended statistical hypothesis tests."
        onNavigate={onNavigate}
        onRunAnalysis={onRunAnalysis}
      />
    );
  }

  const numericCols = profile.columns.filter((c) => c.numericStats && !c.isPotentialId);

  return (
    <div className="space-y-6">
      {/* Real Computed Descriptive Statistics */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Computed Descriptive Statistics &amp; Correlations
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Calculated directly across {profile.rowCount.toLocaleString()} records in {profile.fileName}.
          </p>
        </div>

        {numericCols.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <th className="px-3 py-2.5">Variable</th>
                  <th className="px-3 py-2.5 text-right">Mean</th>
                  <th className="px-3 py-2.5 text-right">Median</th>
                  <th className="px-3 py-2.5 text-right">Mode</th>
                  <th className="px-3 py-2.5 text-right">Std Dev</th>
                  <th className="px-3 py-2.5 text-right">Variance</th>
                  <th className="px-3 py-2.5 text-right">Min</th>
                  <th className="px-3 py-2.5 text-right">Max</th>
                  <th className="px-3 py-2.5 text-right">Skewness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {numericCols.map((col) => {
                  const s = col.numericStats!;
                  return (
                    <tr key={col.name} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-sans font-medium text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-800">{s.mean}</td>
                      <td className="px-3 py-2 text-right text-slate-800">{s.median}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{s.mode ?? '-'}</td>
                      <td className="px-3 py-2 text-right text-slate-800">{s.stdDev}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{s.variance}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{s.min}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{s.max}</td>
                      <td className="px-3 py-2 text-right text-slate-700">{s.skewness}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            No numerical variables available for parametric descriptive summary; review categorical frequency tables in Data Profiling.
          </div>
        )}

        {profile.correlations.length > 0 && (
          <div className="pt-2 space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Top Pairwise Pearson Correlations
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profile.correlations.slice(0, 9).map((pair) => (
                <div
                  key={`${pair.colA}-${pair.colB}`}
                  className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      {pair.colA} ↔ {pair.colB}
                    </div>
                    <div className="text-slate-500 capitalize">{pair.strength} correlation</div>
                  </div>
                  <div
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      pair.absR >= 0.7
                        ? 'text-blue-700'
                        : pair.absR >= 0.4
                          ? 'text-slate-800'
                          : 'text-slate-500'
                    }`}
                  >
                    r = {pair.pearsonR}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* AI-Recommended Statistical Techniques */}
      {analysis ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Recommended Statistical &amp; Analytical Techniques
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Tailored by Gemini AI to the variable types and research questions present in {profile.fileName}.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analysis.statisticalTechniques.map((tech, idx) => (
              <article
                key={`${tech.techniqueName}-${idx}`}
                className="border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500">{tech.category}</div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {tech.techniqueName}
                    </h3>
                  </div>
                </div>

                <div className="text-xs font-mono text-slate-600">
                  Columns: {tech.applicableColumns.join(', ')}
                </div>

                <div className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  <p>
                    <strong className="font-semibold text-slate-900">Purpose: </strong>
                    {tech.purpose}
                  </p>
                  <p>
                    <strong className="font-semibold text-slate-900">Business Usefulness: </strong>
                    {tech.businessUsefulness}
                  </p>
                  <p className="text-slate-500">
                    Interpretation: {tech.interpretationGuidance}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <AIEmptyOrLoading
          profile={profile}
          isAnalyzing={isAnalyzing}
          error={error}
          sectionTitle="AI-Recommended Statistical Methods"
          sectionDescription="Run Gemini AI Analysis to receive tailored hypothesis tests (Chi-square, ANOVA, t-test), regression diagnostics, distribution checks, and time-series tests mapped to your exact columns."
          onNavigate={onNavigate}
          onRunAnalysis={onRunAnalysis}
        />
      )}
    </div>
  );
}
