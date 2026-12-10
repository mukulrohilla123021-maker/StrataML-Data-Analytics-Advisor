import { Fragment, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronRight, Upload } from 'lucide-react';
import type { ColumnProfile, DatasetProfile, NavSectionId } from '../types/analytics';

interface DataProfilingProps {
  profile: DatasetProfile | null;
  onNavigate: (section: NavSectionId) => void;
}

export function DataProfiling({ profile, onNavigate }: DataProfilingProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | ColumnProfile['role']>('all');
  const [expandedCol, setExpandedCol] = useState<string | null>(null);

  const typeChartData = useMemo(() => {
    if (!profile) return [];
    const counts = new Map<string, number>();
    for (const c of profile.columns) {
      counts.set(c.dataType, (counts.get(c.dataType) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([type, count]) => ({ type, count }));
  }, [profile]);

  const missingChartData = useMemo(() => {
    if (!profile) return [];
    return [...profile.columns]
      .filter((c) => c.missingCount > 0)
      .sort((a, b) => b.missingPercentage - a.missingPercentage)
      .slice(0, 10)
      .map((c) => ({
        column: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
        fullName: c.name,
        missingPct: c.missingPercentage,
        missingCount: c.missingCount,
      }));
  }, [profile]);

  const filteredColumns = useMemo(() => {
    if (!profile) return [];
    if (roleFilter === 'all') return profile.columns;
    return profile.columns.filter((c) => c.role === roleFilter);
  }, [profile, roleFilter]);

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">No Dataset Profiled</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload a CSV or Excel dataset to inspect column types, unique cardinalities, missingness, class imbalance, leakage signals, and outliers.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
        >
          <Upload className="h-4 w-4" />
          <span>Upload Dataset</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Rows / Columns</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {profile.rowCount.toLocaleString()} / {profile.columnCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Numerical Vars</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {profile.numericalCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Categorical / Bool</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {profile.categoricalCount + profile.booleanCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Duplicate Records</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {profile.duplicateRowCount} ({profile.duplicateRowPercentage}%)
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Outlier / Constant Cols</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {profile.columnsWithOutliers.length} / {profile.constantColumns.length}
          </div>
        </div>
      </section>

      {/* Pre-Modeling Structural Diagnostics: Target Candidates, Imbalance, Leakage & Temporal Span */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Target Candidates &amp; Class Imbalance Diagnostics
            </h2>
            <p className="text-xs text-slate-500">
              Evaluated before recommending supervised vs. unsupervised modeling strategies.
            </p>
          </div>
          {profile.targetCandidates.length > 0 ? (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {profile.targetCandidates.map((tc) => (
                <div key={tc.columnName} className="p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">
                      {tc.columnName}
                    </span>
                    <span className="text-slate-600">{tc.suggestedTask}</span>
                  </div>
                  <div
                    className={
                      tc.isClassImbalanced ? 'text-amber-700 font-medium' : 'text-slate-600'
                    }
                  >
                    {tc.distributionNote}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No obvious supervised target variable detected. Unsupervised learning (clustering, anomaly detection) or descriptive statistics are recommended.
            </div>
          )}
          <div className="pt-1 text-xs text-slate-600">
            <strong className="font-semibold text-slate-900">Time Dimension: </strong>
            {profile.timeDimensionSummary}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Data Leakage &amp; Multicollinearity Signals
            </h2>
            <p className="text-xs text-slate-500">
              Flags unique identifiers, post-event columns, and near-collinear variable pairs (|r| &ge; 0.75).
            </p>
          </div>
          {profile.leakageSignals.length > 0 ? (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {profile.leakageSignals.map((sig, idx) => (
                <div key={`${sig.column}-${idx}`} className="p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">
                      {sig.column}
                    </span>
                    <span
                      className={
                        sig.severity === 'high' ? 'text-red-700 font-medium' : 'text-amber-700 font-medium'
                      }
                    >
                      {sig.severity === 'high' ? 'High leakage risk' : 'Moderate risk'}
                    </span>
                  </div>
                  <div className="text-slate-600">{sig.reason}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-emerald-50/50 border border-emerald-200 text-xs text-emerald-800">
              No obvious identifier or deterministic data leakage columns flagged.
            </div>
          )}

          {profile.multicollinearPairs.length > 0 && (
            <div className="pt-1 text-xs text-slate-600">
              <strong className="font-semibold text-slate-900">Strong Multicollinearity: </strong>
              {profile.multicollinearPairs
                .slice(0, 4)
                .map((p) => `${p.colA} ↔ ${p.colB} (r=${p.pearsonR})`)
                .join(' · ')}
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Inferred Column Data Types
            </h2>
            <p className="text-xs text-slate-500">
              Breakdown across integer, decimal, categorical, date, boolean, and text columns.
            </p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="type" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Columns" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Missing Values by Column (%)
            </h2>
            <p className="text-xs text-slate-500">
              {missingChartData.length > 0
                ? 'Columns with detected null or sentinel missing values (N/A, null, -).'
                : 'Zero missing values detected across all columns.'}
            </p>
          </div>
          {missingChartData.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={missingChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis dataKey="column" type="category" width={115} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip
                    formatter={(value: unknown) => [`${value}%`, 'Missing Rate']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="missingPct" radius={[0, 4, 4, 0]}>
                    {missingChartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.missingPct >= 15 ? '#dc2626' : '#d97706'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-emerald-700 bg-emerald-50/40">
              100% completeness across all {profile.columnCount} columns.
            </div>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Column-Level Profiling Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Click any row to expand descriptive quantiles, IQR outlier fences, and top categories.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'numerical', label: 'Numerical' },
                { id: 'categorical', label: 'Categorical' },
                { id: 'temporal', label: 'Date' },
                { id: 'boolean', label: 'Boolean' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roleFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <th className="px-3 py-2.5 w-8"></th>
                <th className="px-3 py-2.5">Column Name</th>
                <th className="px-3 py-2.5">Data Type</th>
                <th className="px-3 py-2.5">Variable Role</th>
                <th className="px-3 py-2.5 text-right">Unique</th>
                <th className="px-3 py-2.5 text-right">Missing</th>
                <th className="px-3 py-2.5 text-right">Outliers</th>
                <th className="px-3 py-2.5">Summary / Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredColumns.map((col) => {
                const isExpanded = expandedCol === col.name;
                return (
                  <Fragment key={col.name}>
                    <tr
                      onClick={() => setExpandedCol(isExpanded ? null : col.name)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2.5 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-700">{col.dataType}</td>
                      <td className="px-3 py-2.5 text-slate-600 capitalize">{col.role}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {col.uniqueCount}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                          col.missingPercentage >= 10
                            ? 'text-red-700 font-medium'
                            : col.missingCount > 0
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {col.missingCount} ({col.missingPercentage}%)
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {col.outliers ? col.outliers.count : 0}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 max-w-[260px] truncate">
                        {col.isConstant
                          ? 'Constant column (zero variance)'
                          : col.inconsistencies.length > 0
                            ? col.inconsistencies[0]
                            : col.numericStats
                              ? `Mean ${col.numericStats.mean} · Median ${col.numericStats.median}`
                              : col.topValues[0]
                                ? `Top: "${col.topValues[0].value}" (${col.topValues[0].percentage}%)`
                                : 'Clean'}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={8} className="px-6 py-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {col.numericStats ? (
                              <div className="space-y-2">
                                <div className="text-xs font-semibold text-slate-900">
                                  Numeric Distribution &amp; Outlier Fences
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                                  <div>Min: {col.numericStats.min}</div>
                                  <div>Q1: {col.numericStats.q1}</div>
                                  <div>Median: {col.numericStats.median}</div>
                                  <div>Mean: {col.numericStats.mean}</div>
                                  <div>Q3: {col.numericStats.q3}</div>
                                  <div>Max: {col.numericStats.max}</div>
                                  <div>Std Dev: {col.numericStats.stdDev}</div>
                                  <div>Variance: {col.numericStats.variance}</div>
                                  <div>Skewness: {col.numericStats.skewness}</div>
                                </div>
                                {col.outliers && (
                                  <div className="text-xs text-slate-600 pt-1">
                                    IQR Fences: [{col.outliers.lowerFence}, {col.outliers.upperFence}]
                                    {col.outliers.sampleValues.length > 0 && (
                                      <span> · Sample outliers: {col.outliers.sampleValues.join(', ')}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="text-xs font-semibold text-slate-900">
                                  Sample Values
                                </div>
                                <div className="text-xs font-mono text-slate-600">
                                  {col.sampleValues.join(' · ') || 'No non-null values'}
                                </div>
                              </div>
                            )}

                            <div className="space-y-2">
                              <div className="text-xs font-semibold text-slate-900">
                                Top Observed Values &amp; Consistency Notes
                              </div>
                              <div className="space-y-1 text-xs">
                                {col.topValues.map((tv) => (
                                  <div
                                    key={tv.value}
                                    className="flex items-center justify-between text-slate-700"
                                  >
                                    <span className="truncate max-w-[200px] font-mono">{tv.value}</span>
                                    <span className="font-mono tabular-nums text-slate-500">
                                      {tv.count} ({tv.percentage}%)
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {col.inconsistencies.length > 0 && (
                                <div className="pt-2 text-xs text-amber-800">
                                  Inconsistencies: {col.inconsistencies.join(' | ')}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
