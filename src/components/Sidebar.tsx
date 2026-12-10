import {
  BarChart3,
  Briefcase,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Home,
  Layers,
  ShieldAlert,
  Sigma,
  Target,
  Upload,
  X,
} from 'lucide-react';
import type { DatasetProfile, GeminiAnalysisResult, NavSectionId } from '../types/analytics';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  profile: DatasetProfile | null;
  analysis: GeminiAnalysisResult | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const NAV_ITEMS: {
  id: NavSectionId;
  label: string;
  group: 'Workspace' | 'Profiling & Quality' | 'AI Advisory' | 'Deliverables';
  requiresDataset?: boolean;
  requiresAnalysis?: boolean;
}[] = [
  { id: 'home', label: 'Home Dashboard', group: 'Workspace' },
  { id: 'upload', label: 'Upload Dataset', group: 'Workspace' },
  { id: 'preview', label: 'Dataset Preview', group: 'Profiling & Quality', requiresDataset: true },
  { id: 'profiling', label: 'Data Profiling', group: 'Profiling & Quality', requiresDataset: true },
  { id: 'quality', label: 'Data Quality Report', group: 'Profiling & Quality', requiresDataset: true },
  { id: 'objectives', label: 'Analytical Objectives', group: 'AI Advisory', requiresDataset: true },
  { id: 'recommendations', label: 'ML Recommendations', group: 'AI Advisory', requiresDataset: true },
  { id: 'best-algorithm', label: 'Best Algorithm', group: 'AI Advisory', requiresDataset: true },
  { id: 'statistics', label: 'Statistical Techniques', group: 'AI Advisory', requiresDataset: true },
  { id: 'business-insights', label: 'Business Insights', group: 'AI Advisory', requiresDataset: true },
  { id: 'export', label: 'Export Report', group: 'Deliverables', requiresDataset: true },
];

function getIcon(id: NavSectionId) {
  switch (id) {
    case 'home':
      return Home;
    case 'upload':
      return Upload;
    case 'preview':
      return FileSpreadsheet;
    case 'profiling':
      return BarChart3;
    case 'quality':
      return ShieldAlert;
    case 'objectives':
      return Target;
    case 'recommendations':
      return Layers;
    case 'best-algorithm':
      return CheckCircle2;
    case 'statistics':
      return Sigma;
    case 'business-insights':
      return Briefcase;
    case 'export':
      return Download;
  }
}

export function Sidebar({
  activeSection,
  onSelectSection,
  profile,
  analysis,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const groups: Array<'Workspace' | 'Profiling & Quality' | 'AI Advisory' | 'Deliverables'> = [
    'Workspace',
    'Profiling & Quality',
    'AI Advisory',
    'Deliverables',
  ];

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSection('home');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
            <Database className="h-4 w-4" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            StrataML
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary dashboard navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {groups.map((groupName) => {
          const items = NAV_ITEMS.filter((i) => i.group === groupName);
          return (
            <div key={groupName}>
              <div className="px-3 mb-2 text-xs font-medium text-slate-400">
                {groupName}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = getIcon(item.id);
                  const isActive = activeSection === item.id;
                  const isReady =
                    item.group === 'Workspace' ||
                    (profile && item.group !== 'AI Advisory') ||
                    (profile && item.group === 'AI Advisory');

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectSection(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isActive
                          ? 'bg-slate-900 text-white font-medium'
                          : isReady
                            ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                            : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.group === 'AI Advisory' && analysis && !isActive && (
                        <span className="text-[11px] font-mono text-emerald-700 shrink-0">
                          Ready
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70 shrink-0">
        {profile ? (
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-900 truncate" title={profile.fileName}>
              {profile.fileName}
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {profile.rowCount.toLocaleString()} rows · {profile.columnCount} cols
            </div>
            <div className="text-xs text-slate-500">
              Quality: <span className="font-mono tabular-nums font-medium text-slate-800">{profile.qualityScore.overallScore}/100</span>
              <span aria-hidden="true"> · </span>
              <span>{analysis ? 'AI Complete' : 'Profiled'}</span>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 leading-relaxed">
            No dataset loaded. Upload a CSV or Excel file to begin profiling.
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[270px] max-w-[85vw] h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
}
