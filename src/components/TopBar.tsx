import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Menu,
  PlugZap,
  Sparkles,
} from 'lucide-react';
import type {
  DatasetProfile,
  GeminiAnalysisResult,
  GeminiConnectionStatus,
  NavSectionId,
} from '../types/analytics';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeSection: NavSectionId;
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  isAnalyzing: boolean;
  connectionStatus: GeminiConnectionStatus;
  isTestingConnection: boolean;
  onTestConnection: () => void;
  onRunAnalysis: () => void;
  onExportPdf: () => void;
  onOpenMobileNav: () => void;
}

function getStatusMeta(status: GeminiConnectionStatus) {
  switch (status) {
    case 'connected':
      return { label: 'Connected', icon: CheckCircle2, color: 'text-emerald-700' };
    case 'analysing':
      return { label: 'Analysing', icon: Loader2, color: 'text-blue-700', spin: true };
    case 'quota_exceeded':
      return { label: 'Quota exceeded', icon: AlertTriangle, color: 'text-amber-700' };
    case 'failed':
      return { label: 'Failed', icon: AlertCircle, color: 'text-red-700' };
    default:
      return { label: 'Not tested', icon: PlugZap, color: 'text-slate-500' };
  }
}

export function TopBar({
  activeSection,
  profile,
  analysis,
  isAnalyzing,
  connectionStatus,
  isTestingConnection,
  onTestConnection,
  onRunAnalysis,
  onExportPdf,
  onOpenMobileNav,
}: TopBarProps) {
  const currentItem = NAV_ITEMS.find((i) => i.id === activeSection);
  const statusMeta = getStatusMeta(connectionStatus);
  const StatusIcon = statusMeta.icon;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-400 whitespace-nowrap hidden sm:inline">StrataML</span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-display font-semibold text-slate-900 truncate">
            {currentItem?.label ?? 'Dashboard'}
          </span>
        </nav>

        {profile && (
          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 pl-4 border-l border-slate-200 truncate">
            <span className="font-medium text-slate-700 truncate max-w-[180px]">
              {profile.fileName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              {profile.rowCount} × {profile.columnCount}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div
          className="hidden md:flex items-center gap-2 text-xs pr-3 border-r border-slate-200"
          aria-live="polite"
        >
          <span className="text-slate-400 whitespace-nowrap">Gemini API:</span>
          <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${statusMeta.color}`}>
            <StatusIcon className={`h-3.5 w-3.5 ${statusMeta.spin ? 'animate-spin' : ''}`} />
            <span>{statusMeta.label}</span>
          </span>
          <button
            type="button"
            onClick={onTestConnection}
            disabled={isTestingConnection || isAnalyzing}
            className="ml-1 text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline disabled:opacity-50 whitespace-nowrap"
          >
            {isTestingConnection ? 'Testing...' : 'Test Connection'}
          </button>
        </div>

        {profile && (
          <button
            type="button"
            onClick={onExportPdf}
            className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        )}

        {profile && (
          <button
            type="button"
            onClick={onRunAnalysis}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analysing...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{analysis ? 'Re-run AI Analysis' : 'Run AI Analysis'}</span>
              </>
            )}
          </button>
        )}
      </div>
    </header>
  );
}
