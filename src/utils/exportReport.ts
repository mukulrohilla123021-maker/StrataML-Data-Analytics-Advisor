import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  DatasetProfile,
  GeminiAnalysisResult,
  ParsedDatasetState,
} from '../types/analytics';
import { formatBytes } from './profiler';

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadOriginalDataset(dataset: ParsedDatasetState) {
  const blob = new Blob([dataset.originalFileBuffer], {
    type: dataset.originalMimeType || 'application/octet-stream',
  });
  triggerDownload(blob, dataset.originalFileName);
}

export function downloadCleanedCsv(
  cleanedRows: Record<string, string | number | boolean | null>[],
  headers: string[],
  originalFileName: string
) {
  const escapeCsv = (val: unknown) => {
    if (val === null || val === undefined) return '';
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [
    headers.map(escapeCsv).join(','),
    ...cleanedRows.map((row) => headers.map((h) => escapeCsv(row[h])).join(',')),
  ];
  const baseName = originalFileName.replace(/\.(csv|xlsx|xls)$/i, '');
  triggerDownload(
    new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }),
    `${baseName}_cleaned_copy.csv`
  );
}

export function downloadProfilingReportJson(profile: DatasetProfile) {
  const baseName = profile.fileName.replace(/\.(csv|xlsx|xls)$/i, '');
  const payload = {
    generatedAt: new Date().toISOString(),
    dataset: {
      fileName: profile.fileName,
      activeSheet: profile.activeSheet,
      fileSizeBytes: profile.fileSizeBytes,
      rowCount: profile.rowCount,
      columnCount: profile.columnCount,
      qualityScore: profile.qualityScore,
      duplicateRowCount: profile.duplicateRowCount,
      overallMissingPercentage: profile.overallMissingPercentage,
      constantColumns: profile.constantColumns,
      targetCandidates: profile.targetCandidates,
      leakageSignals: profile.leakageSignals,
      timeDimensionSummary: profile.timeDimensionSummary,
    },
    columns: profile.columns,
    correlations: profile.correlations,
    qualityIssues: profile.qualityIssues,
    preprocessingPlan: profile.preprocessingPlan,
  };
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `${baseName}_profiling_report.json`
  );
}

export function downloadProfilingReportCsv(profile: DatasetProfile) {
  const baseName = profile.fileName.replace(/\.(csv|xlsx|xls)$/i, '');
  const header = [
    'Column',
    'Data Type',
    'Role',
    'Missing Count',
    'Missing %',
    'Unique Values',
    'Constant',
    'Mean',
    'Median',
    'Std Dev',
    'Outliers',
    'Inconsistencies',
  ];
  const escapeCsv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = profile.columns.map((c) => [
    c.name,
    c.dataType,
    c.role,
    c.missingCount,
    `${c.missingPercentage}%`,
    c.uniqueCount,
    c.isConstant ? 'Yes' : 'No',
    c.numericStats?.mean ?? '',
    c.numericStats?.median ?? '',
    c.numericStats?.stdDev ?? '',
    c.outliers?.count ?? 0,
    c.inconsistencies.join('; '),
  ]);
  const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `${baseName}_column_profile.csv`
  );
}

export function downloadAiRecommendationsJson(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResult
) {
  const baseName = profile.fileName.replace(/\.(csv|xlsx|xls)$/i, '');
  const payload = {
    dataset: profile.fileName,
    activeSheet: profile.activeSheet,
    ...analysis,
  };
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `${baseName}_ai_recommendations.json`
  );
}

export function generateCompletePdfReport(
  profile: DatasetProfile,
  analysis: GeminiAnalysisResult | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 48;

  const addSectionHeader = (title: string) => {
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
  };

  const addParagraph = (
    text: string,
    fontSize = 9.5,
    color: [number, number, number] = [51, 65, 85]
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
    if (y + lines.length * (fontSize + 3) > 780) {
      doc.addPage();
      y = 48;
    }
    doc.text(lines, margin, y);
    y += lines.length * (fontSize + 3) + 8;
  };

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('StrataML — Data Analytics & ML Advisory Report', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Dataset: ${profile.fileName} (${profile.activeSheet})  |  Generated: ${new Date().toLocaleString()}`,
    margin,
    60
  );

  y = 112;

  addSectionHeader('1. Dataset Overview & Structural Diagnostics');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    head: [['Metric', 'Value', 'Metric', 'Value']],
    body: [
      ['File Name', profile.fileName, 'File Size', formatBytes(profile.fileSizeBytes)],
      ['Active Sheet', profile.activeSheet, 'Total Rows', String(profile.rowCount)],
      [
        'Total Columns',
        String(profile.columnCount),
        'Duplicate Rows',
        `${profile.duplicateRowCount} (${profile.duplicateRowPercentage}%)`,
      ],
      [
        'Missing Cells',
        `${profile.totalMissingCells} (${profile.overallMissingPercentage}%)`,
        'Quality Score',
        `${profile.qualityScore.overallScore}/100 (${profile.qualityScore.ratingLabel})`,
      ],
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;

  addParagraph(`Time Dimension: ${profile.timeDimensionSummary}`, 8.5);
  if (profile.leakageSignals.length > 0) {
    addParagraph(
      `Leakage & Identifier Warnings: ${profile.leakageSignals
        .map((s) => `${s.column} (${s.severity}): ${s.reason}`)
        .join(' | ')}`,
      8.5,
      [180, 83, 9]
    );
  }

  if (analysis) {
    addParagraph(`Detected Domain: ${analysis.datasetDomain} (Model: ${analysis.modelUsed})`, 10, [
      15,
      23,
      42,
    ]);
    addParagraph(analysis.executiveSummary);
    addParagraph(`ML Appropriateness Assessment: ${analysis.mlAppropriatenessAssessment}`, 9, [
      71,
      85,
      105,
    ]);
  }

  addSectionHeader('2. Automatic Column Profiling');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [['Column', 'Type', 'Role', 'Missing', 'Unique', 'Mean / Top', 'Outliers']],
    body: profile.columns.map((c) => [
      c.name,
      c.dataType,
      c.role,
      `${c.missingCount} (${c.missingPercentage}%)`,
      String(c.uniqueCount),
      c.numericStats ? `Mean: ${c.numericStats.mean}` : c.topValues[0]?.value ?? '-',
      String(c.outliers?.count ?? 0),
    ]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  addSectionHeader('3. Data Quality Findings & Preprocessing Recommendations');
  if (profile.qualityIssues.length === 0) {
    addParagraph('No significant data quality anomalies detected.');
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      head: [['Severity', 'Column', 'Finding', 'Recommendation']],
      body: profile.qualityIssues
        .slice(0, 15)
        .map((q) => [q.severity.toUpperCase(), q.column, q.summary, q.detail]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  }

  const applicablePrep = profile.preprocessingPlan.filter((p) => p.applicable);
  if (applicablePrep.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      head: [['Preprocessing Technique', 'Target Columns', 'Why Necessary']],
      body: applicablePrep.map((p) => [
        p.technique,
        p.targetColumns.slice(0, 5).join(', ') || 'Dataset-wide',
        p.rationale,
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  if (analysis) {
    addSectionHeader('4. Identified Analytical Objectives');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      head: [['Objective', 'Category', 'Paradigm', 'Target', 'Feasibility']],
      body: analysis.analyticalObjectives.map((o) => [
        o.objectiveName,
        o.category,
        o.learningParadigm,
        o.targetVariable,
        o.feasibility,
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

    addSectionHeader('5. Dynamic ML Algorithm Rankings & Suitability Breakdown');
    addParagraph(
      'Note: Recommendation Scores (0-100) represent pre-training dataset fit across Data Size (25), Feature Compatibility (25), Noise/Missing Resilience (25), and Assumption Alignment (25). They do not represent empirical test-set accuracy.',
      8.5
    );
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 7.5 },
      bodyStyles: { fontSize: 7.5 },
      head: [['Rank', 'Algorithm', 'Fit Score', 'Target', 'Evaluation Metrics', 'Why Suitable']],
      body: [...analysis.algorithmRecommendations]
        .sort((a, b) => a.ranking - b.ranking)
        .map((r) => [
          `#${r.ranking}`,
          r.algorithmName,
          `${r.suitabilityScore}/100`,
          r.targetVariable,
          (r.evaluationMetrics ?? []).join(', '),
          r.whySuitable,
        ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

    addSectionHeader('6. Best Algorithm Selection & Evaluation Metrics');
    addParagraph(
      'Notice: Algorithm selections below represent AI-guided pre-modeling recommendations derived from dataset characteristics. They are NOT experimentally verified trained models; empirical cross-validation and holdout testing are required to establish actual predictive accuracy.',
      8.5,
      [180, 83, 9]
    );
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      head: [
        ['Objective', 'Best Algorithm', 'Evaluation Metrics', 'Key Assumptions & Limitations'],
      ],
      body: analysis.bestAlgorithmSelections.map((b) => [
        b.analyticalObjective,
        b.selectedAlgorithm,
        b.evaluationMetrics.join(', '),
        b.assumptionsAndLimitations.slice(0, 2).join('; '),
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

    addSectionHeader('7. Recommended Statistical & Analytical Techniques');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      head: [['Technique', 'Columns', 'Purpose & Business Usefulness']],
      body: analysis.statisticalTechniques.map((s) => [
        `${s.techniqueName} (${s.category})`,
        s.applicableColumns.slice(0, 4).join(', '),
        `${s.purpose} Business Value: ${s.businessUsefulness}`,
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

    addSectionHeader('8. Business Intelligence, Management Decisions & Risks');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      head: [
        [
          'Domain & Objective',
          'Problem & Management Decision Support',
          'Expected Outcome',
          'Risks & Limitations',
        ],
      ],
      body: analysis.businessInsights.map((bi) => [
        `${bi.primaryDomain}\n(${bi.analyticalObjective})`,
        `${bi.businessProblem}\n\nManagement Support: ${bi.managementDecisionSupport}`,
        bi.expectedOutcome,
        bi.limitationsAndRisks.join('; '),
      ]),
    });
  } else {
    addSectionHeader('4. AI Analytical Recommendations');
    addParagraph(
      'Run Gemini AI Analysis in the dashboard to populate algorithm rankings, statistical techniques, and business insights in this PDF report.'
    );
  }

  const baseName = profile.fileName.replace(/\.(csv|xlsx|xls)$/i, '');
  doc.save(`${baseName}_analytics_advisory_report.pdf`);
}
