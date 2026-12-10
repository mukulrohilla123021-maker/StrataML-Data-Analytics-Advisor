import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  PlugZap,
  RotateCcw,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import type {
  GeminiConnectionStatus,
  GeminiTestResult,
  ParsedDatasetState,
} from '../types/analytics';
import { formatBytes } from '../utils/profiler';
import { BENCHMARK_DATASETS, type BenchmarkDatasetMeta } from '../utils/sampleDatasets';

interface UploadDatasetProps {
  dataset: ParsedDatasetState | null;
  onFileSelected: (file: File) => Promise<void>;
  onLoadBuffer: (buffer: ArrayBuffer, fileName: string, mimeType: string) => Promise<void>;
  onSwitchSheet: (sheetName: string) => void;
  onReset: () => void;
  onRunAnalysis: () => void;
  isAnalyzing: boolean;
  parseError: string | null;
  connectionStatus: GeminiConnectionStatus;
  connectionTestResult: GeminiTestResult | null;
  isTestingConnection: boolean;
  onTestConnection: () => void;
}

export function UploadDataset({
  dataset,
  onFileSelected,
  onLoadBuffer,
  onSwitchSheet,
  onReset,
  onRunAnalysis,
  isAnalyzing,
  parseError,
  connectionStatus,
  connectionTestResult,
  isTestingConnection,
  onTestConnection,
}: UploadDatasetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingFile, setIsLoadingFile] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsLoadingFile(true);
    try {
      await onFileSelected(file);
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    await handleFiles(e.dataTransfer.files);
  };

  const handleLoadBenchmark = async (bench: BenchmarkDatasetMeta) => {
    setIsLoadingFile(true);
    try {
      const { buffer, fileName, mimeType } = bench.buildBuffer();
      await onLoadBuffer(buffer, fileName, mimeType);
    } finally {
      setIsLoadingFile(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-4 px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">Gemini API Connection:</span>
            {connectionStatus === 'connected' && (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> Connected
              </span>
            )}
            {connectionStatus === 'analysing' && (
              <span className="inline-flex items-center gap-1 font-medium text-blue-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analysing
              </span>
            )}
            {connectionStatus === 'quota_exceeded' && (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" /> Quota exceeded
              </span>
            )}
            {connectionStatus === 'failed' && (
              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5" /> Failed
              </span>
            )}
            {connectionStatus === 'untested' && (
              <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                <PlugZap className="h-3.5 w-3.5" /> Not tested
              </span>
            )}
          </div>
          {connectionTestResult?.error && (
            <div className="text-red-700">{connectionTestResult.error}</div>
          )}
          {connectionTestResult && !connectionTestResult.error && (
            <div className="text-slate-500">
              <span className="font-mono text-slate-700">{connectionTestResult.modelUsed}</span> ·{' '}
              <span className="font-mono tabular-nums">{connectionTestResult.latencyMs}ms</span> ·{' '}
              {connectionTestResult.responseText}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onTestConnection}
          disabled={isTestingConnection || isAnalyzing}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {isTestingConnection ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Testing...</span>
            </>
          ) : (
            <>
              <PlugZap className="h-3.5 w-3.5" />
              <span>Test Gemini Connection</span>
            </>
          )}
        </button>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">Upload Dataset</h1>
            <p className="mt-1 text-sm text-slate-600">
              Supports CSV (.csv) and Excel (.xlsx, .xls) workbooks with automatic schema and quality profiling.
            </p>
          </div>
          {dataset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Dataset</span>
            </button>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-8 lg:p-12 text-center transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/50'
              : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700">
            <UploadCloud className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-slate-900">
            {isLoadingFile ? 'Parsing spreadsheet...' : 'Drag and drop your CSV or Excel file here'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Accepted formats: .csv, .xlsx, .xls · Original file stays untouched in memory
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isLoadingFile}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <span>Select File from Computer</span>
            </button>
          </div>
        </div>

        {parseError && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            <strong className="font-semibold">Unable to parse file:</strong> {parseError}
          </div>
        )}

        {dataset && (
          <div className="border-t border-slate-200 pt-6 space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-slate-500">File Name</div>
                <div
                  className="mt-1 text-sm font-medium text-slate-900 truncate"
                  title={dataset.profile.fileName}
                >
                  {dataset.profile.fileName}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">File Size</div>
                <div className="mt-1 text-sm font-mono tabular-nums text-slate-900">
                  {formatBytes(dataset.profile.fileSizeBytes)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Row Count</div>
                <div className="mt-1 text-sm font-mono tabular-nums text-slate-900">
                  {dataset.profile.rowCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Column Count</div>
                <div className="mt-1 text-sm font-mono tabular-nums text-slate-900">
                  {dataset.profile.columnCount}
                </div>
              </div>
            </div>

            {dataset.profile.sheetNames.length > 1 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-xs font-medium text-slate-900">
                    Excel Workbook Sheets ({dataset.profile.sheetNames.length} available)
                  </div>
                  <div className="text-xs text-slate-500">
                    Select any worksheet to re-profile its columns and update preview.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {dataset.profile.sheetNames.map((sheet) => (
                    <button
                      key={sheet}
                      type="button"
                      onClick={() => onSwitchSheet(sheet)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        dataset.profile.activeSheet === sheet
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sheet}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Automatic profiling complete: {dataset.profile.qualityIssues.length} quality check(s) logged.
              </div>
              <button
                type="button"
                onClick={onRunAnalysis}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isAnalyzing ? 'Analysing with Gemini AI...' : 'Analyze with Gemini AI'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Test with Benchmark Datasets
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Load any of these three independently structured datasets (CSV and multi-sheet Excel) through the exact same parser, profiler, and live Gemini API pipeline.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BENCHMARK_DATASETS.map((bench) => (
            <div
              key={bench.id}
              className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 bg-slate-50/40"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{bench.domain}</span>
                  <span className="font-mono">{bench.formatLabel}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {bench.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{bench.description}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleLoadBenchmark(bench)}
                disabled={isLoadingFile}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Load {bench.fileName}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
