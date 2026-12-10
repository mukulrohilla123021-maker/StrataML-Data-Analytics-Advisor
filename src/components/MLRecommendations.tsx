import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  DatasetProfile,
  GeminiAnalysisResult,
  NavSectionId,
  SessionComparisonEntry,
} from '../types/analytics';
import { AIEmptyOrLoading } from './AIEmptyOrLoading';

interface MLRecommendationsProps {
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  error: string | null;
  sessionHistory: SessionComparisonEntry[];
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

export function MLRecommendations({
  profile,
  analysis,
  isAnalyzing,
  error,
  sessionHistory,
  onNavigate,
  onRunAnalysis,
}: MLRecommendationsProps) {
  const [selectedObjective, setSelectedObjective] = useState<string>('all');

  const objectivesList = useMemo(() => {
    if (!analysis) return [];
    return Array.from(new Set(analysis.algorithmRecommendations.map((r) => r.analyticalObjective)));
  }, [analysis]);

  const sortedRecommendations = useMemo(() => {
    if (!analysis) return [];
    const list = [...analysis.algorithmRecommendations].sort((a, b) => a.ranking - b.ranking);
    if (selectedObjective === 'all') return list;
    return list.filter((r) => r.analyticalObjective === selectedObjective);
  }, [analysis, selectedObjective]);

  if (!profile || !analysis) {
    return (
      <AIEmptyOrLoading
        profile={profile}
        isAnalyzing={isAnalyzing}
        error={error}
        sectionTitle="Dynamic Machine Learning Algorithm Recommendations"
        sectionDescription="Gemini dynamically evaluates your dataset's sample count, feature mix, class imbalance, leakage risk, missingness, and temporal structure to rank suitable algorithms with transparent 4-factor recommendation scores."
        onNavigate={onNavigate}
        onRunAnalysis={onRunAnalysis}
      />
    );
  }

  const chartData = sortedRecommendations.map((r) => ({
    name: r.algorithmName.length > 22 ? `${r.algorithmName.slice(0, 20)}…` : r.algorithmName,
    score: r.suitabilityScore,
    rank: r.ranking,
  }));

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Dynamic Machine Learning Algorithm Recommendations
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Scores (0–100) are transparent pre-training recommendation scores grounded in dataset size, feature compatibility, noise resilience, and assumption alignment—not actual trained model accuracy.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSelectedObjective('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedObjective === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Objectives ({analysis.algorithmRecommendations.length})
            </button>
            {objectivesList.map((obj) => (
              <button
                key={obj}
                type="button"
                onClick={() => setSelectedObjective(obj)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap max-w-[200px] truncate ${
                  selectedObjective === obj
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title={obj}
              >
                {obj}
              </button>
            ))}
          </div>
        </div>

        <div className="h-56 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip
                formatter={(value: unknown) => [`${value}/100`, 'Recommendation Score (Pre-Training)']}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="score" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="space-y-4">
        {sortedRecommendations.map((rec) => (
          <article
            key={`${rec.ranking}-${rec.algorithmName}`}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  Rank #{rec.ranking} · {rec.analyticalObjective}
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {rec.algorithmName}
                </h2>
              </div>
              <div className="text-left md:text-right shrink-0">
                <div className="text-xs text-slate-500">
                  Recommendation Score (Not Model Accuracy)
                </div>
                <div className="font-mono text-xl font-bold text-blue-700 tabular-nums">
                  {rec.suitabilityScore} / 100
                </div>
              </div>
            </div>

            {/* Transparent 4-Factor Suitability Breakdown */}
            {rec.scoreBreakdown && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">Data Size Fit</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                      {rec.scoreBreakdown.dataSizeFit} / 25
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Feature Compatibility</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                      {rec.scoreBreakdown.featureCompatibility} / 25
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Noise &amp; Missing Resilience</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                      {rec.scoreBreakdown.noiseAndMissingResilience} / 25
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Assumption Alignment</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                      {rec.scoreBreakdown.assumptionAlignment} / 25
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-600">{rec.scoreBreakdown.scoringNote}</div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 font-medium">Target Variable: </span>
                <span className="font-mono text-slate-900">{rec.targetVariable}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Input Variables: </span>
                <span className="font-mono text-slate-700">
                  {rec.inputVariables.join(', ')}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">Why It Is Suitable</div>
              <p className="text-sm text-slate-700 leading-relaxed">{rec.whySuitable}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-5 pt-2">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-emerald-800">Advantages</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {rec.advantages.map((adv, idx) => (
                    <li key={idx}>{adv}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-amber-800">Disadvantages</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {(rec.disadvantages?.length ? rec.disadvantages : rec.limitations).map((dis, idx) => (
                    <li key={idx}>{dis}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">Required Preprocessing</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {rec.preprocessingRequirements.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-blue-800">
                  Suitable Evaluation Metrics
                </div>
                <ul className="space-y-1 text-xs font-mono text-slate-700 list-disc pl-4">
                  {rec.evaluationMetrics.map((met, idx) => (
                    <li key={idx}>{met}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-700">
              <strong className="font-semibold text-slate-900">Expected Outcomes: </strong>
              {rec.expectedOutcomes}
            </div>
          </article>
        ))}
      </section>

      {sessionHistory.length >= 2 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Comparative Session History Across Uploaded Datasets
            </h2>
            <p className="text-xs text-slate-500">
              Side-by-side verification that recommendations adapt dynamically to each dataset.
            </p>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <th className="px-3 py-2">Dataset</th>
                  <th className="px-3 py-2">Domain</th>
                  <th className="px-3 py-2">Primary Objective</th>
                  <th className="px-3 py-2">Top Ranked Algorithm</th>
                  <th className="px-3 py-2 text-right">Fit Score</th>
                  <th className="px-3 py-2">Model</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessionHistory.map((item, idx) => (
                  <tr key={`${item.fileName}-${idx}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-900">{item.fileName}</td>
                    <td className="px-3 py-2 text-slate-700">{item.domain}</td>
                    <td className="px-3 py-2 text-slate-700">{item.primaryObjective}</td>
                    <td className="px-3 py-2 font-medium text-blue-700">{item.topAlgorithm}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                      {item.topSuitabilityScore}/100
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-500">{item.modelUsed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
