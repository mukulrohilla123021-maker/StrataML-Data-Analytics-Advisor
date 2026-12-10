import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { parseWorkbookBuffer } from './src/utils/profiler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local then .env without overriding externally injected secrets
const envLocalPath = path.resolve(__dirname, '.env.local');
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: false });
}
dotenv.config({ override: false });

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function isValidApiKey(key: string | undefined): key is string {
  return Boolean(key && key.trim() !== '' && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidApiKey(apiKey)) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets (or .env on local runs) and restart the server.'
    );
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');

      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 1200 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function generateWithSupportedFlashModel(
  ai: GoogleGenAI,
  contents: string,
  config: {
    systemInstruction?: string;
    responseMimeType?: string;
  }
): Promise<{ text: string; modelUsed: string }> {
  let usedModel = PRIMARY_MODEL;
  let response;

  try {
    response = await callGeminiWithRetry(
      () =>
        ai.models.generateContent({
          model: PRIMARY_MODEL,
          contents,
          config: {
            ...config,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
      1
    );
  } catch (primaryErr: unknown) {
    const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    const isTransientOverload =
      primaryMsg.includes('503') ||
      primaryMsg.includes('UNAVAILABLE') ||
      primaryMsg.includes('high demand') ||
      primaryMsg.includes('429') ||
      primaryMsg.includes('RESOURCE_EXHAUSTED');

    if (!isTransientOverload) {
      throw primaryErr;
    }

    usedModel = FALLBACK_MODEL;
    response = await callGeminiWithRetry(
      () =>
        ai.models.generateContent({
          model: FALLBACK_MODEL,
          contents,
          config,
        }),
      3
    );
  }

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }
  return { text, modelUsed: usedModel };
}

function extractReadableError(rawMessage: string): string {
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    // plain string
  }
  return rawMessage;
}

function mapGeminiErrorResponse(err: unknown): { statusCode: number; userMessage: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
  const readable = extractReadableError(rawMessage);
  const lower = rawMessage.toLowerCase();

  if (
    rawMessage.includes('GEMINI_API_KEY is not configured') ||
    rawMessage.includes('API_KEY_INVALID') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthenticated') ||
    rawMessage.includes('401')
  ) {
    return {
      statusCode: 401,
      userMessage:
        'Invalid or missing Gemini API key. Check your GEMINI_API_KEY in Settings > Secrets and restart the server.',
    };
  }
  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('403') ||
    lower.includes('access restricted') ||
    lower.includes('api_key_service_blocked') ||
    lower.includes('referer')
  ) {
    return {
      statusCode: 403,
      userMessage:
        `Gemini API access restricted (403): ${readable}. Verify that GEMINI_API_KEY has Generative Language API access enabled without restrictive HTTP-referrer or IP blocks.`,
    };
  }
  if (
    rawMessage.includes('RESOURCE_EXHAUSTED') ||
    rawMessage.includes('429') ||
    lower.includes('quota')
  ) {
    return {
      statusCode: 429,
      userMessage:
        'Gemini API quota exceeded or rate limit reached (429). Please wait a moment and retry, or check billing/quota limits.',
    };
  }
  if (
    rawMessage.includes('INVALID_ARGUMENT') ||
    rawMessage.includes('400') ||
    rawMessage.includes('NOT_FOUND') ||
    rawMessage.includes('404')
  ) {
    return {
      statusCode: 400,
      userMessage: `Invalid Gemini API request: ${readable}`,
    };
  }
  if (
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    return {
      statusCode: 502,
      userMessage: `Network error reaching Gemini API: ${readable}. Check outbound connectivity and retry.`,
    };
  }
  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    return {
      statusCode: 503,
      userMessage:
        'Gemini model is temporarily experiencing high demand (503). Please retry in a few seconds.',
    };
  }
  return { statusCode: 500, userMessage: readable };
}

function buildCompactProfilePayload(profile: Record<string, unknown>) {
  const cols = Array.isArray(profile.columns) ? profile.columns : [];
  const compactColumns = cols.map((c: Record<string, unknown>) => ({
    name: c.name,
    dataType: c.dataType,
    role: c.role,
    missingPercentage: c.missingPercentage,
    uniqueCount: c.uniqueCount,
    isConstant: c.isConstant,
    isPotentialId: c.isPotentialId,
    numericStats: c.numericStats ?? null,
    outliersCount: (c.outliers as { count?: number } | undefined)?.count ?? 0,
    topValues: Array.isArray(c.topValues) ? c.topValues.slice(0, 4) : [],
    inconsistencies: c.inconsistencies ?? [],
  }));

  return {
    fileName: profile.fileName,
    activeSheet: profile.activeSheet,
    rowCount: profile.rowCount,
    columnCount: profile.columnCount,
    numericalCount: profile.numericalCount,
    categoricalCount: profile.categoricalCount,
    temporalCount: profile.temporalCount,
    booleanCount: profile.booleanCount,
    overallMissingPercentage: profile.overallMissingPercentage,
    duplicateRowCount: profile.duplicateRowCount,
    constantColumns: profile.constantColumns,
    columnsWithOutliers: profile.columnsWithOutliers,
    targetCandidates: profile.targetCandidates ?? [],
    leakageSignals: profile.leakageSignals ?? [],
    multicollinearPairs: Array.isArray(profile.multicollinearPairs)
      ? profile.multicollinearPairs.slice(0, 8)
      : [],
    timeDimensionSummary: profile.timeDimensionSummary ?? '',
    qualityScore: profile.qualityScore,
    topCorrelations: Array.isArray(profile.correlations)
      ? profile.correlations.slice(0, 12)
      : [],
    columns: compactColumns,
    sampleRows: Array.isArray(profile.sampleRowsForAI)
      ? profile.sampleRowsForAI.slice(0, 5)
      : [],
  };
}

function clampScore(val: unknown, max: number): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : Math.round(max * 0.75);
  return Math.max(0, Math.min(max, Math.round(num)));
}

function validateAndNormalizeAnalysis(parsed: unknown): Record<string, unknown> {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI response was not a valid JSON object.');
  }
  const obj = parsed as Record<string, unknown>;
  const requiredArrays = [
    'analyticalObjectives',
    'algorithmRecommendations',
    'bestAlgorithmSelections',
    'statisticalTechniques',
    'businessInsights',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key]) || (obj[key] as unknown[]).length === 0) {
      throw new Error(`AI response missing non-empty "${key}" array.`);
    }
  }
  if (typeof obj.executiveSummary !== 'string' || typeof obj.datasetDomain !== 'string') {
    throw new Error('AI response missing required executiveSummary or datasetDomain.');
  }
  if (typeof obj.mlAppropriatenessAssessment !== 'string') {
    throw new Error('AI response missing required mlAppropriatenessAssessment.');
  }

  const recs = (obj.algorithmRecommendations as Record<string, unknown>[]).map((rec, idx) => {
    if (!rec.algorithmName || !rec.analyticalObjective || !rec.whySuitable) {
      throw new Error(`Algorithm recommendation at index ${idx} is missing required fields.`);
    }
    const rawBd = (rec.scoreBreakdown as Record<string, unknown> | undefined) ?? {};
    const dataSizeFit = clampScore(rawBd.dataSizeFit, 25);
    const featureCompatibility = clampScore(rawBd.featureCompatibility, 25);
    const noiseAndMissingResilience = clampScore(rawBd.noiseAndMissingResilience, 25);
    const assumptionAlignment = clampScore(rawBd.assumptionAlignment, 25);
    const computedSuitability =
      dataSizeFit + featureCompatibility + noiseAndMissingResilience + assumptionAlignment;

    const disadvantages =
      Array.isArray(rec.disadvantages) && rec.disadvantages.length > 0
        ? rec.disadvantages
        : Array.isArray(rec.limitations) && rec.limitations.length > 0
          ? rec.limitations
          : ['Requires empirical hyperparameter tuning and cross-validation.'];

    const evaluationMetrics =
      Array.isArray(rec.evaluationMetrics) && rec.evaluationMetrics.length > 0
        ? rec.evaluationMetrics
        : ['Cross-validated score on task-appropriate holdout metric'];

    return {
      ...rec,
      ranking: typeof rec.ranking === 'number' ? rec.ranking : idx + 1,
      suitabilityScore: computedSuitability,
      scoreBreakdown: {
        dataSizeFit,
        featureCompatibility,
        noiseAndMissingResilience,
        assumptionAlignment,
        scoringNote:
          typeof rawBd.scoringNote === 'string' && rawBd.scoringNote.trim()
            ? rawBd.scoringNote
            : 'Weighted sum across sample size fit, feature compatibility, noise/missingness resilience, and assumption alignment.',
      },
      disadvantages,
      limitations:
        Array.isArray(rec.limitations) && rec.limitations.length > 0
          ? rec.limitations
          : disadvantages,
      evaluationMetrics,
    };
  });

  const insights = (obj.businessInsights as Record<string, unknown>[]).map((bi, idx) => {
    if (!bi.businessProblem || !bi.proposedAnalyticalSolution) {
      throw new Error(`Business insight at index ${idx} is missing required fields.`);
    }
    return {
      ...bi,
      managementDecisionSupport:
        typeof bi.managementDecisionSupport === 'string' && bi.managementDecisionSupport.trim()
          ? bi.managementDecisionSupport
          : bi.potentialBusinessApplication ||
            'Supports data-driven resource allocation and risk prioritization.',
      decisionsImproved:
        Array.isArray(bi.decisionsImproved) && bi.decisionsImproved.length > 0
          ? bi.decisionsImproved
          : [String(bi.expectedOutcome || 'Operational and strategic planning decisions')],
    };
  });

  return {
    ...obj,
    algorithmRecommendations: recs,
    businessInsights: insights,
  };
}

async function runLiveGeminiConnectionTest() {
  const started = Date.now();
  try {
    const ai = getGeminiClient();
    const { text, modelUsed } = await generateWithSupportedFlashModel(
      ai,
      'Respond with one concise sentence confirming the Gemini Data Analytics Advisor API connection is operational.',
      {}
    );

    return {
      statusCode: 200,
      payload: {
        status: 'connected',
        modelUsed,
        responseText: text,
        latencyMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
      },
    };
  } catch (err: unknown) {
    const { statusCode, userMessage } = mapGeminiErrorResponse(err);
    console.error('[gemini/test] Error:', userMessage);
    return {
      statusCode,
      payload: {
        status: statusCode === 429 ? 'quota_exceeded' : 'failed',
        error: userMessage,
        latencyMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
      },
    };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '25mb' }));

  // Malformed JSON body guard
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ error: 'Malformed JSON payload sent to server.' });
        return;
      }
      next(err);
    }
  );

  // Health endpoint: performs a real Gemini verification check by default (or skips only if ?verify=false)
  app.get('/api/health', async (req, res) => {
    const verifyGemini = req.query.verify !== 'false';
    if (!verifyGemini) {
      res.json({
        status: isValidApiKey(process.env.GEMINI_API_KEY) ? 'configured' : 'missing_key',
        apiKeyConfigured: isValidApiKey(process.env.GEMINI_API_KEY),
        primaryModel: PRIMARY_MODEL,
        fallbackModel: FALLBACK_MODEL,
      });
      return;
    }
    const check = await runLiveGeminiConnectionTest();
    res.status(check.statusCode).json(check.payload);
  });

  // Dedicated Test Gemini Connection endpoint
  app.post('/api/gemini/test', async (_req, res) => {
    const check = await runLiveGeminiConnectionTest();
    res.status(check.statusCode).json(check.payload);
  });

  // Dedicated backend profiling endpoint for uploaded CSV/Excel buffers
  app.post('/api/profile', (req, res) => {
    try {
      const { base64Buffer, fileName, mimeType, sheetName } = req.body ?? {};
      if (typeof base64Buffer !== 'string' || typeof fileName !== 'string' || !base64Buffer) {
        res.status(400).json({ error: 'Missing file payload or file name for backend profiling.' });
        return;
      }

      const nodeBuf = Buffer.from(base64Buffer, 'base64');
      const arrayBuffer = nodeBuf.buffer.slice(
        nodeBuf.byteOffset,
        nodeBuf.byteOffset + nodeBuf.byteLength
      );
      const parsed = parseWorkbookBuffer(
        arrayBuffer,
        fileName,
        nodeBuf.byteLength,
        typeof mimeType === 'string' ? mimeType : '',
        typeof sheetName === 'string' ? sheetName : undefined
      );

      res.json({
        profile: parsed.profile,
        headers: parsed.headers,
        profiledOnBackend: true,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to profile uploaded spreadsheet on server.';
      res.status(400).json({ error: message });
    }
  });

  // Dedicated AI Analysis endpoint
  app.post('/api/analyze', async (req, res) => {
    try {
      const { profile } = req.body ?? {};
      if (!profile || !Array.isArray(profile.columns) || profile.columns.length === 0) {
        res.status(400).json({
          error:
            'Invalid dataset profile. Please upload and profile a valid CSV or Excel dataset first.',
        });
        return;
      }

      const ai = getGeminiClient();
      const compactProfile = buildCompactProfilePayload(profile);

      const schemaContract = `{
  "datasetDomain": "string (e.g. Banking & Credit Risk)",
  "executiveSummary": "string (2-4 sentences)",
  "mlAppropriatenessAssessment": "string (honest evaluation of supervised ML vs unsupervised vs descriptive/statistical analysis)",
  "analyticalObjectives": [
    {
      "id": "string",
      "objectiveName": "string",
      "category": "Classification | Regression | Clustering | Customer Segmentation | Sales Forecasting | Time-Series Analysis | Anomaly Detection | Association Analysis | Descriptive Analytics | Predictive Analytics",
      "learningParadigm": "Supervised | Unsupervised | Time-Series | Descriptive / Statistical",
      "targetVariable": "string (exact column name or 'None (Unsupervised)')",
      "inputVariables": ["exact column names (exclude leakage/ID columns)"],
      "feasibility": "High | Moderate | Exploratory Only",
      "mlWarranted": true,
      "rationale": "string",
      "dataSufficiencyNote": "string"
    }
  ],
  "algorithmRecommendations": [
    {
      "algorithmName": "string",
      "ranking": 1,
      "suitabilityScore": 86,
      "scoreBreakdown": {
        "dataSizeFit": 22,
        "featureCompatibility": 23,
        "noiseAndMissingResilience": 21,
        "assumptionAlignment": 20,
        "scoringNote": "string explaining how dataset size, feature types, missingness/outliers, and assumptions yielded this recommendation score"
      },
      "analyticalObjective": "string (must match an objectiveName above)",
      "targetVariable": "string",
      "inputVariables": ["exact column names"],
      "whySuitable": "string (cite dataset row count, feature types, imbalance, skewness, or leakage notes)",
      "advantages": ["string"],
      "disadvantages": ["string"],
      "limitations": ["string"],
      "preprocessingRequirements": ["string"],
      "evaluationMetrics": ["string (e.g. PR-AUC, F1-Score, RMSE, Silhouette Score)"],
      "expectedOutcomes": "string"
    }
  ],
  "bestAlgorithmSelections": [
    {
      "analyticalObjective": "string (one entry per objective)",
      "selectedAlgorithm": "string",
      "whyRecommended": "string",
      "alternativesCompared": [
        {
          "algorithmName": "string",
          "comparisonSummary": "string",
          "relativeTradeoff": "string"
        }
      ],
      "strengths": ["string"],
      "weaknesses": ["string"],
      "evaluationMetrics": ["string"],
      "assumptionsAndLimitations": ["string"],
      "verificationDisclaimer": "string (explicitly state this is an AI pre-modeling recommendation score, not empirically tested model accuracy)"
    }
  ],
  "statisticalTechniques": [
    {
      "techniqueName": "string",
      "category": "Descriptive Statistics | Correlation & Association | Hypothesis Testing | Regression & Trend | Time-Series & Distribution",
      "applicableColumns": ["exact column names"],
      "purpose": "string",
      "businessUsefulness": "string",
      "interpretationGuidance": "string"
    }
  ],
  "businessInsights": [
    {
      "analyticalObjective": "string",
      "primaryDomain": "Banking & Finance | Sales & Marketing | Retail Business | Customer Relationship Management | Business Operations | Risk Management",
      "secondaryDomains": ["string"],
      "businessProblem": "string",
      "managementDecisionSupport": "string (how this analysis helps management)",
      "decisionsImproved": ["specific operational or strategic decisions improved"],
      "proposedAnalyticalSolution": "string",
      "potentialBusinessApplication": "string",
      "expectedOutcome": "string",
      "businessBenefits": ["string"],
      "limitationsAndRisks": ["string"]
    }
  ]
}`;

      const systemInstruction = `You are a Principal Data Scientist and Business Analytics Advisor.
Analyze the provided dataset profile (row count, feature count, exact column names, data types, target candidates, class imbalance, leakage signals, multicollinearity, temporal span, missingness, distributions, outliers, correlations, and sample rows) and produce rigorous, dataset-specific recommendations.

STRICT RULES:
1. Reference ONLY exact column names present in the dataset profile. Exclude identifier/leakage columns from model inputVariables and warn about them.
2. Do NOT force supervised machine learning if there is no suitable target variable or if sample size is insufficient; recommend unsupervised learning (K-Means, DBSCAN, Hierarchical Clustering, Isolation Forest, Association Rules) or descriptive/statistical analysis when warranted.
3. Do NOT restrict ML algorithms to a predefined list. Select algorithms matching dataset size, feature types, class imbalance, interpretability, and assumptions (e.g., Logistic Regression, Random Forest, XGBoost, LightGBM, CatBoost, Ridge/Lasso, SVM, Naive Bayes, Decision Tree, K-Means, DBSCAN, Hierarchical Clustering, GMM, Isolation Forest, ARIMA/SARIMAX, Prophet, etc.).
4. Transparent Suitability Scoring: Each algorithm's scoreBreakdown has 4 integer sub-scores (each 0-25): dataSizeFit, featureCompatibility, noiseAndMissingResilience, assumptionAlignment, and suitabilityScore MUST equal their sum (0-100). Explain the math in scoringNote.
5. Provide 2-4 analytical objectives, 5-8 ranked ML algorithm recommendations (with advantages, disadvantages, required preprocessing, and evaluationMetrics), 1 best algorithm selection per objective (comparing >= 2 alternatives), 5-8 statistical techniques citing exact columns, and 1 business insight item per objective detailing businessProblem, managementDecisionSupport, decisionsImproved, expectedOutcome, businessBenefits, and limitationsAndRisks.
6. CRITICAL EPISTEMOLOGICAL HONESTY: Label suitability scores strictly as recommendation scores, NEVER claim an algorithm is the most accurate without training and testing.
7. Return ONLY valid JSON strictly matching:\n${schemaContract}`;

      const basePrompt = `Analyze this profiled dataset and return the complete structured JSON advisory:\n\n${JSON.stringify(compactProfile, null, 2)}`;

      let validated: Record<string, unknown> | null = null;
      let usedModel = PRIMARY_MODEL;
      let lastValidationError = '';

      for (let valAttempt = 1; valAttempt <= 2; valAttempt++) {
        const promptToUse =
          valAttempt === 1
            ? basePrompt
            : `${basePrompt}\n\nIMPORTANT CORRECTION: Your previous JSON output failed validation (${lastValidationError}). Ensure every required top-level array is non-empty and every algorithm includes scoreBreakdown (4 integers 0-25), disadvantages, and evaluationMetrics.`;

        const result = await generateWithSupportedFlashModel(ai, promptToUse, {
          systemInstruction,
          responseMimeType: 'application/json',
        });
        usedModel = result.modelUsed;

        try {
          const parsed = JSON.parse(result.text);
          validated = validateAndNormalizeAnalysis(parsed);
          break;
        } catch (parseOrValErr: unknown) {
          lastValidationError =
            parseOrValErr instanceof Error ? parseOrValErr.message : 'Invalid JSON structure';
          if (valAttempt === 2) {
            throw new Error(`Gemini returned incomplete JSON after retry: ${lastValidationError}`);
          }
        }
      }

      res.json({
        ...validated,
        analyzedAt: new Date().toISOString(),
        modelUsed: usedModel,
      });
    } catch (err: unknown) {
      const { statusCode, userMessage } = mapGeminiErrorResponse(err);
      console.error('[api/analyze] Error:', userMessage);
      res.status(statusCode).json({ error: userMessage });
    }
  });

  // Never let unmatched /api/* routes fall through to SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res
          .status(503)
          .send('Production bundle not found. Run "npm run build" before starting in production mode.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`StrataML server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
