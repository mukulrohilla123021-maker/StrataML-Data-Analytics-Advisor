import { useMemo, useState } from 'react';
import { Search, Upload } from 'lucide-react';
import type { DatasetProfile, NavSectionId } from '../types/analytics';
import { formatBytes } from '../utils/profiler';

interface DatasetPreviewProps {
  profile: DatasetProfile | null;
  onNavigate: (section: NavSectionId) => void;
  onSwitchSheet: (sheetName: string) => void;
}

export function DatasetPreview({
  profile,
  onNavigate,
  onSwitchSheet,
}: DatasetPreviewProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPreviewRows = useMemo(() => {
    if (!profile) return [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return profile.previewRows;
    return profile.previewRows.filter((row) =>
      Object.values(row).some((val) =>
        val !== null && String(val).toLowerCase().includes(q)
      )
    );
  }, [profile, searchTerm]);

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">No Dataset Loaded</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload a CSV or Excel file first to inspect the first 20 rows and verify column parsing.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
        >
          <Upload className="h-4 w-4" />
          <span>Go to Upload Dataset</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Dataset Preview (First 20 Rows)
            </h1>
            <div className="mt-1 text-xs text-slate-500">
              <span className="font-medium text-slate-700">{profile.fileName}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">{formatBytes(profile.fileSizeBytes)}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">
                {profile.rowCount.toLocaleString()} total rows
              </span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">{profile.columnCount} columns</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {profile.sheetNames.length > 1 && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {profile.sheetNames.map((sheet) => (
                  <button
                    key={sheet}
                    type="button"
                    onClick={() => onSwitchSheet(sheet)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      profile.activeSheet === sheet
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sheet}
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter preview rows..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 w-52"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2.5 text-xs font-mono font-medium text-slate-500 whitespace-nowrap w-12">
                  #
                </th>
                {profile.columns.map((col) => (
                  <th
                    key={col.name}
                    className="px-3 py-2.5 text-xs font-semibold text-slate-900 whitespace-nowrap"
                  >
                    <div>{col.name}</div>
                    <div className="text-[11px] font-mono font-normal text-slate-500">
                      {col.dataType}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredPreviewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={profile.columns.length + 1}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No preview rows match "{searchTerm}".
                  </td>
                </tr>
              ) : (
                filteredPreviewRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3 py-2 font-mono text-slate-400 tabular-nums">
                      {rIdx + 1}
                    </td>
                    {profile.columns.map((col) => {
                      const val = row[col.name];
                      const isNumeric = col.dataType === 'integer' || col.dataType === 'decimal';
                      return (
                        <td
                          key={col.name}
                          className={`px-3 py-2 whitespace-nowrap max-w-[220px] truncate ${
                            isNumeric ? 'font-mono tabular-nums text-right text-slate-800' : 'text-slate-700'
                          }`}
                          title={val === null ? 'Missing' : String(val)}
                        >
                          {val === null ? (
                            <span className="font-mono text-amber-700">null</span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
