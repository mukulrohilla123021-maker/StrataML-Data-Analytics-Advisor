export type ColumnDataType =
  | 'integer'
  | 'decimal'
  | 'text'
  | 'date'
  | 'categorical'
  | 'boolean';

export type GeminiConnectionStatus =
  | 'untested'
  | 'analysing'
  | 'connected'
  | 'failed'
  | 'quota_exceeded';

export interface GeminiTestResult {
  status: GeminiConnectionStatus;
  modelUsed: string;
  responseText: string;
  latencyMs: number;
  checkedAt: string;
  error?: string;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  mode: number | null;
  stdDev: number;
  variance: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
}

export interface OutlierSummary {
  count: number;
  percentage: number;
  lowerFence: number;
  upperFence: number;
  sampleValues: number[];
}

export interface TopValueItem {
  value: string;
  count: number;
  percentage: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  dataType: ColumnDataType;
  role: 'numerical' | 'categorical' | 'temporal' | 'boolean' | 'text' | 'identifier';
  totalCount: number;
  nonNullCount: number;
  missingCount: number;
  missingPercentage: number;
  uniqueCount: number;
  uniquePercentage: number;
  isConstant: boolean;
  isPotentialId: boolean;
  numericStats?: NumericStats;
  outliers?: OutlierSummary;
  topValues: TopValueItem[];
  inconsistencies: string[];
  sampleValues: string[];
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
  absR: number;
  strength: 'strong' | 'moderate' | 'weak';
}

export interface TargetCandidateSummary {
  columnName: string;
  suggestedTask: 'Binary Classification' | 'Multi-Class Classification' | 'Regression';
  uniqueClassesOrValues: number;
  minorityClassName?: string;
  minorityClassPercentage?: number;
  isClassImbalanced: boolean;
  imbalanceRatio?: number;
  distributionNote: string;
}

export interface LeakageSignal {
  column: string;
  severity: 'high' | 'moderate';
  reason: string;
}

export interface QualityIssue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category:
    | 'missing_values'
    | 'duplicates'
    | 'outliers'
    | 'constant_column'
    | 'inconsistent_data'
    | 'type_mismatch'
    | 'high_cardinality';
  column: string;
  summary: string;
  affectedCount: number;
  affectedPercentage: number;
  detail: string;
}

export interface PreprocessingRecommendation {
  id: string;
  technique:
    | 'Missing Value Treatment'
    | 'Duplicate Removal'
    | 'Outlier Detection & Treatment'
    | 'Data Cleaning'
    | 'Data Normalisation'
    | 'Data Standardisation'
    | 'Categorical Encoding'
    | 'Data Type Correction'
    | 'Date Conversion';
  applicable: boolean;
  priority: 'high' | 'medium' | 'low' | 'optional';
  targetColumns: string[];
  recommendedAction: string;
  rationale: string;
  cautionNote: string;
}

export interface QualityScoreBreakdown {
  overallScore: number;
  completenessScore: number;
  uniquenessScore: number;
  consistencyScore: number;
  validityScore: number;
  ratingLabel: 'Excellent' | 'Good' | 'Fair' | 'Needs Attention';
}

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'csv' | 'xlsx' | 'xls';
  sheetNames: string[];
  activeSheet: string;
  rowCount: number;
  columnCount: number;
  numericalCount: number;
  categoricalCount: number;
  temporalCount: number;
  booleanCount: number;
  textCount: number;
  identifierCount: number;
  totalMissingCells: number;
  overallMissingPercentage: number;
  duplicateRowCount: number;
  duplicateRowPercentage: number;
  constantColumns: string[];
  columnsWithOutliers: string[];
  inconsistentColumns: string[];
  targetCandidates: TargetCandidateSummary[];
  leakageSignals: LeakageSignal[];
  multicollinearPairs: CorrelationPair[];
  timeDimensionSummary: string;
  columns: ColumnProfile[];
  correlations: CorrelationPair[];
  qualityIssues: QualityIssue[];
  qualityScore: QualityScoreBreakdown;
  preprocessingPlan: PreprocessingRecommendation[];
  previewRows: Record<string, string | number | boolean | null>[];
  sampleRowsForAI: Record<string, string | number | boolean | null>[];
}

export interface ParsedDatasetState {
  profile: DatasetProfile;
  headers: string[];
  rawRows: Record<string, unknown>[];
  originalFileBuffer: ArrayBuffer;
  originalFileName: string;
  originalMimeType: string;
  profiledOnBackend?: boolean;
}

export interface AnalyticalObjective {
  id: string;
  objectiveName: string;
  category:
    | 'Classification'
    | 'Regression'
    | 'Clustering'
    | 'Customer Segmentation'
    | 'Sales Forecasting'
    | 'Time-Series Analysis'
    | 'Anomaly Detection'
    | 'Association Analysis'
    | 'Descriptive Analytics'
    | 'Predictive Analytics';
  learningParadigm: 'Supervised' | 'Unsupervised' | 'Time-Series' | 'Descriptive / Statistical';
  targetVariable: string;
  inputVariables: string[];
  feasibility: 'High' | 'Moderate' | 'Exploratory Only';
  mlWarranted: boolean;
  rationale: string;
  dataSufficiencyNote: string;
}

export interface SuitabilityScoreBreakdown {
  dataSizeFit: number; // 0-25
  featureCompatibility: number; // 0-25
  noiseAndMissingResilience: number; // 0-25
  assumptionAlignment: number; // 0-25
  scoringNote: string;
}

export interface MLAlgorithmRecommendation {
  algorithmName: string;
  ranking: number;
  suitabilityScore: number;
  scoreBreakdown: SuitabilityScoreBreakdown;
  analyticalObjective: string;
  targetVariable: string;
  inputVariables: string[];
  whySuitable: string;
  advantages: string[];
  disadvantages: string[];
  limitations: string[];
  preprocessingRequirements: string[];
  evaluationMetrics: string[];
  expectedOutcomes: string;
}

export interface AlternativeComparison {
  algorithmName: string;
  comparisonSummary: string;
  relativeTradeoff: string;
}

export interface BestAlgorithmSelection {
  analyticalObjective: string;
  selectedAlgorithm: string;
  whyRecommended: string;
  alternativesCompared: AlternativeComparison[];
  strengths: string[];
  weaknesses: string[];
  evaluationMetrics: string[];
  assumptionsAndLimitations: string[];
  verificationDisclaimer: string;
}

export interface StatisticalTechnique {
  techniqueName: string;
  category:
    | 'Descriptive Statistics'
    | 'Correlation & Association'
    | 'Hypothesis Testing'
    | 'Regression & Trend'
    | 'Time-Series & Distribution';
  applicableColumns: string[];
  purpose: string;
  businessUsefulness: string;
  interpretationGuidance: string;
}

export interface BusinessInsightItem {
  analyticalObjective: string;
  primaryDomain:
    | 'Banking & Finance'
    | 'Sales & Marketing'
    | 'Retail Business'
    | 'Customer Relationship Management'
    | 'Business Operations'
    | 'Risk Management';
  secondaryDomains: string[];
  businessProblem: string;
  managementDecisionSupport: string;
  decisionsImproved: string[];
  proposedAnalyticalSolution: string;
  potentialBusinessApplication: string;
  expectedOutcome: string;
  businessBenefits: string[];
  limitationsAndRisks: string[];
}

export interface GeminiAnalysisResult {
  datasetDomain: string;
  executiveSummary: string;
  mlAppropriatenessAssessment: string;
  analyticalObjectives: AnalyticalObjective[];
  algorithmRecommendations: MLAlgorithmRecommendation[];
  bestAlgorithmSelections: BestAlgorithmSelection[];
  statisticalTechniques: StatisticalTechnique[];
  businessInsights: BusinessInsightItem[];
  analyzedAt: string;
  modelUsed: string;
}

export interface SessionComparisonEntry {
  fileName: string;
  activeSheet: string;
  rowCount: number;
  columnCount: number;
  qualityScore: number;
  domain: string;
  primaryObjective: string;
  topAlgorithm: string;
  topSuitabilityScore: number;
  modelUsed: string;
  analyzedAt: string;
}

export type NavSectionId =
  | 'home'
  | 'upload'
  | 'preview'
  | 'profiling'
  | 'quality'
  | 'objectives'
  | 'recommendations'
  | 'best-algorithm'
  | 'statistics'
  | 'business-insights'
  | 'export';
