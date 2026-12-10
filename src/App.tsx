import { useState } from 'react';
import type {
  GeminiAnalysisResult,
  GeminiConnectionStatus,
  GeminiTestResult,
  NavSectionId,
  ParsedDatasetState,
  SessionComparisonEntry,
} from './types/analytics';
import { parseSpreadsheetFile, parseWorkbookBuffer } from './utils/profiler';
import { generateCompletePdfReport } from './utils/exportReport';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeDashboard } from './components/HomeDashboard';
import { UploadDataset } from './components/UploadDataset';
import { DatasetPreview } from './components/DatasetPreview';
import { DataProfiling } from './components/DataProfiling';
import { DataQualityReport } from './components/DataQualityReport';
import { AnalyticalObjectives } from './components/AnalyticalObjectives';
import { MLRecommendations } from './components/MLRecommendations';
import { BestAlgorithmSelection } from './components/BestAlgorithmSelection';
import { StatisticalTechniques } from './components/StatisticalTechniques';
import { BusinessInsights } from './components/BusinessInsights';
import { ExportReport } from './components/ExportReport';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function safeParseApiResponse(response: Response): Promise<{
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
  errorText: string;
}> {
  const rawText = await response.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
  } catch {
    data = null;
  }

  if (response.ok && data) {
    return { ok: true, status: response.status, data, errorText: '' };
  }

  if (data && typeof data.error === 'string' && data.error.trim()) {
    return { ok: false, status: response.status, data, errorText: data.error };
  }

  const trimmed = rawText.trim();
  if (response.status === 403 || trimmed.toLowerCase().includes('access restricted')) {
    return {
      ok: false,
      status: 403,
      data,
      errorText:
        'HTTP 403 (Access restricted): The hosting gateway or API proxy denied the request. If you opened the Shared App URL without authorization, sign into your Google AI Studio account or use the authorized Development App URL, and verify GEMINI_API_KEY restrictions in Google AI Studio.',
    };
  }

  return {
    ok: false,
    status: response.status,
    data,
    errorText: trimmed
      ? `Server returned HTTP ${response.status}: ${trimmed.slice(0, 180)}`
      : `Request failed with HTTP ${response.status}.`,
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dataset, setDataset] = useState<ParsedDatasetState | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<GeminiAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [connectionStatus, setConnectionStatus] =
    useState<GeminiConnectionStatus>('untested');
  const [connectionTestResult, setConnectionTestResult] =
    useState<GeminiTestResult | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  const [sessionHistory, setSessionHistory] = useState<SessionComparisonEntry[]>([]);

  const profileViaBackendOrFallback = async (
    localParsed: ParsedDatasetState,
    sheetName?: string
  ): Promise<ParsedDatasetState> => {
    try {
      const base64Buffer = arrayBufferToBase64(localParsed.originalFileBuffer);
      const resp = await fetch('/api/profile', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Buffer,
          fileName: localParsed.originalFileName,
          mimeType: localParsed.originalMimeType,
          sheetName,
        }),
      });
      const parsed = await safeParseApiResponse(resp);
      if (parsed.ok && parsed.data?.profile) {
        return {
          ...localParsed,
          profile: parsed.data.profile as ParsedDatasetState['profile'],
          headers: (parsed.data.headers as string[] | undefined) ?? localParsed.headers,
          profiledOnBackend: true,
        };
      }
    } catch {
      // Fallback gracefully to local parsed profile if offline/transient
    }
    return localParsed;
  };

  const handleFileSelected = async (file: File) => {
    setParseError(null);
    setAnalysisError(null);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      setParseError('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
      return;
    }
    try {
      const localParsed = await parseSpreadsheetFile(file);
      const synced = await profileViaBackendOrFallback(localParsed);
      setDataset(synced);
      setAnalysis(null);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to read spreadsheet.');
    }
  };

  const handleLoadBuffer = async (buffer: ArrayBuffer, fileName: string, mimeType: string) => {
    setParseError(null);
    setAnalysisError(null);
    try {
      const localParsed = parseWorkbookBuffer(buffer, fileName, buffer.byteLength, mimeType);
      const synced = await profileViaBackendOrFallback(localParsed);
      setDataset(synced);
      setAnalysis(null);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse benchmark dataset.');
    }
  };

  const handleSwitchSheet = async (sheetName: string) => {
    if (!dataset) return;
    setParseError(null);
    setAnalysisError(null);
    try {
      const localParsed = parseWorkbookBuffer(
        dataset.originalFileBuffer,
        dataset.originalFileName,
        dataset.originalFileBuffer.byteLength,
        dataset.originalMimeType,
        sheetName
      );
      const synced = await profileViaBackendOrFallback(localParsed, sheetName);
      setDataset(synced);
      setAnalysis(null);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to switch worksheet.');
    }
  };

  const handleReset = () => {
    setDataset(null);
    setAnalysis(null);
    setParseError(null);
    setAnalysisError(null);
  };

  const handleTestGeminiConnection = async () => {
    setIsTestingConnection(true);
    setConnectionStatus('analysing');
    try {
      const response = await fetch('/api/gemini/test', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
      });
      const parsed = await safeParseApiResponse(response);

      if (!parsed.ok || !parsed.data) {
        const nextStatus: GeminiConnectionStatus =
          parsed.status === 429 ? 'quota_exceeded' : 'failed';
        setConnectionStatus(nextStatus);
        setConnectionTestResult({
          status: nextStatus,
          modelUsed: '',
          responseText: '',
          latencyMs: typeof parsed.data?.latencyMs === 'number' ? parsed.data.latencyMs : 0,
          checkedAt:
            typeof parsed.data?.checkedAt === 'string'
              ? parsed.data.checkedAt
              : new Date().toISOString(),
          error: parsed.errorText,
        });
        return;
      }

      setConnectionStatus('connected');
      setConnectionTestResult({
        status: 'connected',
        modelUsed: String(parsed.data.modelUsed ?? ''),
        responseText: String(parsed.data.responseText ?? ''),
        latencyMs: Number(parsed.data.latencyMs ?? 0),
        checkedAt: String(parsed.data.checkedAt ?? new Date().toISOString()),
      });
    } catch (err: unknown) {
      setConnectionStatus('failed');
      setConnectionTestResult({
        status: 'failed',
        modelUsed: '',
        responseText: '',
        latencyMs: 0,
        checkedAt: new Date().toISOString(),
        error:
          err instanceof Error
            ? `Network failure while testing Gemini connection: ${err.message}`
            : 'Network failure while testing Gemini connection.',
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (!dataset) return;
    setIsAnalyzing(true);
    setAnalysisError(null);
    setConnectionStatus('analysing');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: dataset.profile }),
      });

      const parsed = await safeParseApiResponse(response);
      if (!parsed.ok || !parsed.data) {
        setConnectionStatus(parsed.status === 429 ? 'quota_exceeded' : 'failed');
        throw new Error(parsed.errorText);
      }

      const result = parsed.data as unknown as GeminiAnalysisResult;
      setAnalysis(result);
      setConnectionStatus('connected');

      const topRec = [...result.algorithmRecommendations].sort(
        (a, b) => a.ranking - b.ranking
      )[0];

      setSessionHistory((prev) => {
        const filtered = prev.filter(
          (e) =>
            !(
              e.fileName === dataset.profile.fileName &&
              e.activeSheet === dataset.profile.activeSheet
            )
        );
        return [
          ...filtered,
          {
            fileName: dataset.profile.fileName,
            activeSheet: dataset.profile.activeSheet,
            rowCount: dataset.profile.rowCount,
            columnCount: dataset.profile.columnCount,
            qualityScore: dataset.profile.qualityScore.overallScore,
            domain: result.datasetDomain,
            primaryObjective: result.analyticalObjectives[0]?.objectiveName ?? 'Exploratory Analysis',
            topAlgorithm: topRec?.algorithmName ?? 'N/A',
            topSuitabilityScore: topRec?.suitabilityScore ?? 0,
            modelUsed: result.modelUsed,
            analyzedAt: result.analyzedAt,
          },
        ];
      });

      if (activeSection === 'upload' || activeSection === 'home') {
        setActiveSection('recommendations');
      }
    } catch (err: unknown) {
      if (connectionStatus === 'analysing') {
        setConnectionStatus('failed');
      }
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Failed to communicate with the Gemini analytics endpoint.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExportPdf = () => {
    if (!dataset) return;
    generateCompletePdfReport(dataset.profile, analysis);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        profile={dataset?.profile ?? null}
        analysis={analysis}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          profile={dataset?.profile ?? null}
          analysis={analysis}
          isAnalyzing={isAnalyzing}
          connectionStatus={connectionStatus}
          isTestingConnection={isTestingConnection}
          onTestConnection={() => void handleTestGeminiConnection()}
          onRunAnalysis={() => void handleRunAnalysis()}
          onExportPdf={handleExportPdf}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-4 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {analysisError &&
            activeSection !== 'objectives' &&
            activeSection !== 'recommendations' &&
            activeSection !== 'best-algorithm' &&
            activeSection !== 'statistics' &&
            activeSection !== 'business-insights' && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
              >
                <strong className="font-semibold">Gemini AI Error:</strong> {analysisError}
              </div>
            )}

          {activeSection === 'home' && (
            <HomeDashboard
              profile={dataset?.profile ?? null}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              connectionStatus={connectionStatus}
              connectionTestResult={connectionTestResult}
              isTestingConnection={isTestingConnection}
              sessionHistory={sessionHistory}
              onTestConnection={() => void handleTestGeminiConnection()}
              onNavigate={setActiveSection}
              onRunAnalysis={() => void handleRunAnalysis()}
            />
          )}

          {activeSection === 'upload' && (
            <UploadDataset
              dataset={dataset}
              onFileSelected={handleFileSelected}
              onLoadBuffer={handleLoadBuffer}
              onSwitchSheet={(s) => void handleSwitchSheet(s)}
              onReset={handleReset}
              onRunAnalysis={() => void handleRunAnalysis()}
              isAnalyzing={isAnalyzing}
              parseError={parseError}
              connectionStatus={connectionStatus}
              connectionTestResult={connectionTestResult}
              isTestingConnection={isTestingConnection}
              onTestConnection={() => void handleTestGeminiConnection()}
            />
          )}

          {activeSection === 'preview' && (
            <DatasetPreview
              profile={dataset?.profile ?? null}
              onNavigate={setActiveSection}
              onSwitchSheet={(s) => void handleSwitchSheet(s)}
            />
          )}

          {activeSection === 'profiling' && (
            <DataProfiling
              profile={dataset?.profile ?? null}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'quality' && (
            <DataQualityReport dataset={dataset} onNavigate={setActiveSection} />
          )}

          {activeSection === 'objectives' && (
            <AnalyticalObjectives
              profile={dataset?.profile ?? null}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              onNavigate={setActiveSection}
              onRunAnalysis={() => void handleRunAnalysis()}
            />
          )}

          {activeSection === 'recommendations' && (
            <MLRecommendations
              profile={dataset?.profile ?? null}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              sessionHistory={sessionHistory}
              onNavigate={setActiveSection}
              onRunAnalysis={() => void handleRunAnalysis()}
            />
          )}

          {activeSection === 'best-algorithm' && (
            <BestAlgorithmSelection
              profile={dataset?.profile ?? null}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              onNavigate={setActiveSection}
              onRunAnalysis={() => void handleRunAnalysis()}
            />
          )}

          {activeSection === 'statistics' && (
            <StatisticalTechniques
              profile={dataset?.profile ?? null}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              onNavigate={setActiveSection}
              onRunAnalysis={() => void handleRunAnalysis()}
            />
          )}

          {activeSection === 'business-insights' && (
            <BusinessInsights
              profile={dataset?.profile ?? null}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              onNavigate={setActiveSection}
              onRunAnalysis={() => void handleRunAnalysis()}
            />
          )}

          {activeSection === 'export' && (
            <ExportReport
              dataset={dataset}
              analysis={analysis}
              onNavigate={setActiveSection}
              onReset={handleReset}
            />
          )}
        </main>
      </div>
    </div>
  );
}
