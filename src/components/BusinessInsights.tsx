import type { DatasetProfile, GeminiAnalysisResult, NavSectionId } from '../types/analytics';
import { AIEmptyOrLoading } from './AIEmptyOrLoading';

interface BusinessInsightsProps {
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  error: string | null;
  onNavigate: (section: NavSectionId) => void;
  onRunAnalysis: () => void;
}

const BUSINESS_DOMAINS = [
  'Banking & Finance',
  'Sales & Marketing',
  'Retail Business',
  'Customer Relationship Management',
  'Business Operations',
  'Risk Management',
];

export function BusinessInsights({
  profile,
  analysis,
  isAnalyzing,
  error,
  onNavigate,
  onRunAnalysis,
}: BusinessInsightsProps) {
  if (!profile || !analysis) {
    return (
      <AIEmptyOrLoading
        profile={profile}
        isAnalyzing={isAnalyzing}
        error={error}
        sectionTitle="Business Intelligence & Strategic Insights"
        sectionDescription="Run Gemini AI Analysis to translate analytical objectives into concrete business problems, management decision support, improved operational decisions, expected outcomes, and risks."
        onNavigate={onNavigate}
        onRunAnalysis={onRunAnalysis}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="text-xs text-slate-500">
          Primary Detected Domain:{' '}
          <span className="font-medium text-slate-900">{analysis.datasetDomain}</span>
        </div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          Business Intelligence, Management Decisions &amp; Risk Assessment
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Connects each analytical objective to management decision-making across key enterprise domains ({BUSINESS_DOMAINS.join(' · ')}).
        </p>
      </section>

      <section className="space-y-5">
        {analysis.businessInsights.map((item, idx) => (
          <article
            key={`${item.analyticalObjective}-${idx}`}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs text-slate-500">
                  {item.primaryDomain}
                  {item.secondaryDomains.length > 0 &&
                    ` · Also applicable to: ${item.secondaryDomains.join(', ')}`}
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {item.analyticalObjective}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  What Business Problem Can Be Solved?
                </div>
                <p className="text-slate-700 leading-relaxed">{item.businessProblem}</p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  How Analysis Helps Management
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {item.managementDecisionSupport}
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  Proposed Analytical Solution
                </div>
                <p className="text-slate-700 leading-relaxed">{item.proposedAnalyticalSolution}</p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  Potential Business Application
                </div>
                <p className="text-slate-700 leading-relaxed">{item.potentialBusinessApplication}</p>
              </div>
            </div>

            <div className="pt-2 space-y-1 text-sm">
              <div className="text-xs font-semibold text-slate-900">
                Expected Business Outcomes
              </div>
              <p className="text-slate-700 leading-relaxed">{item.expectedOutcome}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t border-slate-100">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-blue-800">Decisions Improved</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {item.decisionsImproved.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-emerald-800">Business Benefits</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {item.businessBenefits.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-red-800">Limitations &amp; Risks</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {item.limitationsAndRisks.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
