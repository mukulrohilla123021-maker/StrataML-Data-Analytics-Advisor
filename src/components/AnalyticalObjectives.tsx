import type { DatasetProfile, GeminiAnalysisResult, NavSectionId } from '../types/analytics';
import { AIEmptyOrLoading } from './AIEmptyOrLoading';

interface AnalyticalObjectivesProps {
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  error: string | null;
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

export function AnalyticalObjectives({
  profile,
  analysis,
  isAnalyzing,
  error,
  onNavigate,
  onRunAnalysis,
}: AnalyticalObjectivesProps) {
  if (!profile || !analysis) {
    return (
      <AIEmptyOrLoading
        profile={profile}
        isAnalyzing={isAnalyzing}
        error={error}
        sectionTitle="Analytical Objectives Identification"
        sectionDescription="Gemini AI examines your profiled schema, variable types, and sample distributions to determine whether supervised prediction, unsupervised segmentation, time-series forecasting, anomaly detection, or descriptive statistical analysis is most appropriate."
        onNavigate={onNavigate}
        onRunAnalysis={onRunAnalysis}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="text-xs text-slate-500">
          <span>Domain: {analysis.datasetDomain}</span>
          <span aria-hidden="true"> · </span>
          <span>{analysis.analyticalObjectives.length} Objectives Identified</span>
        </div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          Identified Analytical Objectives &amp; ML Suitability
        </h1>
        <p className="text-sm text-slate-700 leading-relaxed">
          {analysis.mlAppropriatenessAssessment}
        </p>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {analysis.analyticalObjectives.map((obj, idx) => (
          <div
            key={obj.id || idx}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {obj.category} · {obj.learningParadigm}
                </span>
                <span
                  className={`font-medium ${
                    obj.feasibility === 'High'
                      ? 'text-emerald-700'
                      : obj.feasibility === 'Moderate'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                  }`}
                >
                  Feasibility: {obj.feasibility}
                </span>
              </div>

              <h2 className="font-display text-lg font-semibold text-slate-900">
                0{idx + 1}. {obj.objectiveName}
              </h2>

              <p className="text-sm text-slate-600 leading-relaxed">{obj.rationale}</p>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <div>
                  <span className="text-slate-500">Target Variable: </span>
                  <span className="font-mono font-medium text-slate-900">
                    {obj.targetVariable}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">ML Warranted: </span>
                  <span className="font-medium text-slate-900">
                    {obj.mlWarranted ? 'Yes (Predictive / Pattern ML)' : 'No (Descriptive / Statistical Preferred)'}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-500">Input Variables: </span>
                <span className="font-mono text-slate-700">
                  {obj.inputVariables.join(', ')}
                </span>
              </div>

              <div className="text-slate-500">
                Data Sufficiency: {obj.dataSufficiencyNote}
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
