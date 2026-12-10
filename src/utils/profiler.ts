import * as XLSX from 'xlsx';
import type {
  ColumnDataType,
  ColumnProfile,
  CorrelationPair,
  DatasetProfile,
  LeakageSignal,
  NumericStats,
  OutlierSummary,
  ParsedDatasetState,
  PreprocessingRecommendation,
  QualityIssue,
  QualityScoreBreakdown,
  TargetCandidateSummary,
  TopValueItem,
} from '../types/analytics';

const MISSING_SENTINELS = new Set([
  '',
  'na',
  'n/a',
  'null',
  'none',
  'nan',
  'undefined',
  '-',
  '--',
  '?',
  'missing',
]);

const BOOLEAN_TRUE = new Set(['true', 'yes', 'y', '1', 't']);
const BOOLEAN_FALSE = new Set(['false', 'no', 'n', '0', 'f']);

function isMissingValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  if (typeof val === 'string') {
    return MISSING_SENTINELS.has(val.trim().toLowerCase());
  }
  return false;
}

function parseNumericCandidate(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/[$,€£%]/g, '').replace(/,/g, '');
    if (!cleaned) return null;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
      const parsed = Number(cleaned);
      if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function parseDateCandidate(val: unknown): { valid: boolean; formatHint: string; timestamp?: number } {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return { valid: true, formatHint: 'excel_date', timestamp: val.getTime() };
  }
  if (typeof val !== 'string') return { valid: false, formatHint: '' };
  const s = val.trim();
  if (!s || /^\d+(\.\d+)?$/.test(s)) return { valid: false, formatHint: '' };

  let formatHint = 'other';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) formatHint = 'iso_ymd';
  else if (/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(s)) formatHint = 'slash_dmy_or_mdy';
  else if (/^\d{1,2}-\d{1,2}-\d{2,4}/.test(s)) formatHint = 'dash_dmy';
  else if (/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}/.test(s)) formatHint = 'month_name';
  else return { valid: false, formatHint: '' };

  const ts = Date.parse(s);
  if (Number.isNaN(ts)) return { valid: false, formatHint: '' };
  const yr = new Date(ts).getUTCFullYear();
  if (yr < 1900 || yr > 2100) return { valid: false, formatHint: '' };
  return { valid: true, formatHint, timestamp: ts };
}

function isBooleanCandidate(val: unknown): boolean {
  if (typeof val === 'boolean') return true;
  if (typeof val === 'string') {
    const norm = val.trim().toLowerCase();
    return BOOLEAN_TRUE.has(norm) || BOOLEAN_FALSE.has(norm);
  }
  if (typeof val === 'number') {
    return val === 0 || val === 1;
  }
  return false;
}

function roundTo(n: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function computeNumericStats(numbers: number[]): { stats: NumericStats; outliers: OutlierSummary } {
  const sorted = [...numbers].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  const freq = new Map<number, number>();
  let bestVal: number | null = null;
  let bestCount = 1;
  for (const v of sorted) {
    const c = (freq.get(v) ?? 0) + 1;
    freq.set(v, c);
    if (c > bestCount) {
      bestCount = c;
      bestVal = v;
    }
  }

  const sqDiffs = sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0);
  const variance = n > 1 ? sqDiffs / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);

  let skewness = 0;
  if (n >= 3 && stdDev > 0) {
    const cubed = sorted.reduce((acc, v) => acc + Math.pow((v - mean) / stdDev, 3), 0);
    skewness = (n / ((n - 1) * (n - 2))) * cubed;
  }

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outlierVals = sorted.filter((v) => v < lowerFence || v > upperFence);

  return {
    stats: {
      min: roundTo(min),
      max: roundTo(max),
      mean: roundTo(mean),
      median: roundTo(median),
      mode: bestVal !== null ? roundTo(bestVal) : null,
      stdDev: roundTo(stdDev),
      variance: roundTo(variance),
      q1: roundTo(q1),
      q3: roundTo(q3),
      iqr: roundTo(iqr),
      skewness: roundTo(skewness, 3),
    },
    outliers: {
      count: outlierVals.length,
      percentage: roundTo((outlierVals.length / n) * 100, 2),
      lowerFence: roundTo(lowerFence),
      upperFence: roundTo(upperFence),
      sampleValues: outlierVals.slice(0, 6).map((v) => roundTo(v)),
    },
  };
}

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  if (xs.length < 3 || xs.length !== ys.length) return null;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return null;
  return roundTo(num / den, 3);
}

function normalizeCellForPreview(val: unknown): string | number | boolean | null {
  if (isMissingValue(val)) return null;
  if (val instanceof Date) return val.toISOString().split('T')[0];
  if (typeof val === 'boolean' || typeof val === 'number') return val;
  return String(val);
}

export function getFileFormat(fileName: string): 'csv' | 'xlsx' | 'xls' {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.xls')) return 'xls';
  return 'csv';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function parseSpreadsheetFile(
  file: File,
  preferredSheet?: string
): Promise<ParsedDatasetState> {
  const buffer = await file.arrayBuffer();
  return parseWorkbookBuffer(buffer, file.name, file.size, file.type || '', preferredSheet);
}

export function parseWorkbookBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  fileSizeBytes: number,
  mimeType: string,
  preferredSheet?: string
): ParsedDatasetState {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetNames = workbook.SheetNames;
  if (!sheetNames || sheetNames.length === 0) {
    throw new Error('The uploaded workbook contains no readable sheets.');
  }

  const activeSheet =
    preferredSheet && sheetNames.includes(preferredSheet) ? preferredSheet : sheetNames[0];
  const worksheet = workbook.Sheets[activeSheet];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: null,
    blankrows: false,
  });

  if (matrix.length < 2) {
    throw new Error(
      `Sheet "${activeSheet}" needs at least a header row and one data row (found ${matrix.length} rows).`
    );
  }

  const rawHeaderRow = matrix[0] as unknown[];
  const headers: string[] = [];
  const usedNames = new Map<string, number>();

  rawHeaderRow.forEach((cell, idx) => {
    const base =
      cell !== null && cell !== undefined && String(cell).trim() !== ''
        ? String(cell).trim()
        : `Column_${idx + 1}`;
    const count = usedNames.get(base) ?? 0;
    usedNames.set(base, count + 1);
    headers.push(count === 0 ? base : `${base}_${count + 1}`);
  });

  const rawRows: Record<string, unknown>[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const rowArr = matrix[r] as unknown[];
    const rowObj: Record<string, unknown> = {};
    let hasAnyValue = false;
    for (let c = 0; c < headers.length; c++) {
      const val = rowArr[c] ?? null;
      if (!isMissingValue(val)) hasAnyValue = true;
      rowObj[headers[c]] = val;
    }
    if (hasAnyValue) {
      rawRows.push(rowObj);
    }
  }

  if (rawRows.length === 0) {
    throw new Error(`Sheet "${activeSheet}" contains headers but no populated data rows.`);
  }

  const profile = profileDataset(rawRows, headers, {
    fileName,
    fileSizeBytes,
    fileFormat: getFileFormat(fileName),
    sheetNames,
    activeSheet,
  });

  return {
    profile,
    headers,
    rawRows,
    originalFileBuffer: buffer,
    originalFileName: fileName,
    originalMimeType: mimeType,
  };
}

export function profileDataset(
  rawRows: Record<string, unknown>[],
  headers: string[],
  meta: {
    fileName: string;
    fileSizeBytes: number;
    fileFormat: 'csv' | 'xlsx' | 'xls';
    sheetNames: string[];
    activeSheet: string;
  }
): DatasetProfile {
  const rowCount = rawRows.length;
  const columnCount = headers.length;

  const seenRowHashes = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of rawRows) {
    const hash = headers
      .map((h) => {
        const v = row[h];
        if (isMissingValue(v)) return '__MISSING__';
        if (v instanceof Date) return v.toISOString();
        return String(v).trim();
      })
      .join('||');
    if (seenRowHashes.has(hash)) {
      duplicateRowCount++;
    } else {
      seenRowHashes.add(hash);
    }
  }
  const duplicateRowPercentage = roundTo((duplicateRowCount / rowCount) * 100, 2);

  const columns: ColumnProfile[] = [];
  const numericValuesByCol = new Map<string, (number | null)[]>();
  const dateTimestampsByCol = new Map<string, number[]>();
  const qualityIssues: QualityIssue[] = [];

  let totalMissingCells = 0;
  let totalInconsistentCells = 0;
  let totalOutlierCells = 0;

  headers.forEach((colName, idx) => {
    const values = rawRows.map((r) => r[colName]);
    let missingCount = 0;
    const nonNullRaw: unknown[] = [];
    const normalizedStrings: string[] = [];

    let numericMatches = 0;
    let integerMatches = 0;
    let booleanMatches = 0;
    let dateMatches = 0;
    const dateFormats = new Set<string>();
    const timestamps: number[] = [];
    const parsedNumsPerRow: (number | null)[] = [];
    const validNumbers: number[] = [];
    let currencyFormattedCount = 0;
    let whitespaceIssueCount = 0;

    for (const v of values) {
      if (isMissingValue(v)) {
        missingCount++;
        parsedNumsPerRow.push(null);
        continue;
      }

      nonNullRaw.push(v);
      const str = v instanceof Date ? v.toISOString().split('T')[0] : String(v);
      const trimmed = str.trim();
      if (str !== trimmed) whitespaceIssueCount++;
      normalizedStrings.push(trimmed);

      if (typeof v === 'string' && /[$€£%]/.test(v)) {
        currencyFormattedCount++;
      }

      const num = parseNumericCandidate(v);
      if (num !== null) {
        numericMatches++;
        if (Number.isInteger(num)) integerMatches++;
        parsedNumsPerRow.push(num);
        validNumbers.push(num);
      } else {
        parsedNumsPerRow.push(null);
      }

      if (isBooleanCandidate(v)) {
        booleanMatches++;
      }

      const dateCheck = parseDateCandidate(v);
      if (dateCheck.valid) {
        dateMatches++;
        dateFormats.add(dateCheck.formatHint);
        if (dateCheck.timestamp !== undefined) {
          timestamps.push(dateCheck.timestamp);
        }
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = nonNullRaw.length;
    const missingPercentage = roundTo((missingCount / rowCount) * 100, 2);

    const uniqueMap = new Map<string, number>();
    const caseFoldMap = new Map<string, Set<string>>();
    for (const s of normalizedStrings) {
      uniqueMap.set(s, (uniqueMap.get(s) ?? 0) + 1);
      const lower = s.toLowerCase();
      if (!caseFoldMap.has(lower)) caseFoldMap.set(lower, new Set());
      caseFoldMap.get(lower)!.add(s);
    }

    const uniqueCount = uniqueMap.size;
    const uniquePercentage = nonNullCount > 0 ? roundTo((uniqueCount / nonNullCount) * 100, 2) : 0;
    const isConstant = uniqueCount <= 1 && nonNullCount > 0;

    let dataType: ColumnDataType = 'text';
    const ratioNum = nonNullCount > 0 ? numericMatches / nonNullCount : 0;
    const ratioBool = nonNullCount > 0 ? booleanMatches / nonNullCount : 0;
    const ratioDate = nonNullCount > 0 ? dateMatches / nonNullCount : 0;

    const hasAlphaBool = normalizedStrings.some((s) =>
      ['true', 'false', 'yes', 'no', 'y', 'n', 't', 'f'].includes(s.toLowerCase())
    );

    if (nonNullCount === 0) {
      dataType = 'text';
    } else if (ratioBool >= 0.85 && (hasAlphaBool || uniqueCount <= 2)) {
      dataType = 'boolean';
    } else if (ratioDate >= 0.8) {
      dataType = 'date';
      if (timestamps.length > 0) dateTimestampsByCol.set(colName, timestamps);
    } else if (ratioNum >= 0.8) {
      dataType = integerMatches === numericMatches ? 'integer' : 'decimal';
    } else if (
      uniqueCount <= Math.max(25, Math.floor(rowCount * 0.25)) &&
      uniqueCount < nonNullCount
    ) {
      dataType = 'categorical';
    } else {
      dataType = 'text';
    }

    const lowerName = colName.toLowerCase();
    const nameLooksLikeId =
      /(^id$|_id$|id$|code$|uuid$|account_no|customer_no|transaction_id|invoice_no|order_id)/.test(
        lowerName
      );
    const isPotentialId =
      nonNullCount >= 5 &&
      ((uniqueCount === nonNullCount && (nameLooksLikeId || dataType === 'text')) ||
        (nameLooksLikeId && uniquePercentage >= 85));

    let role: ColumnProfile['role'] = 'text';
    if (isPotentialId) role = 'identifier';
    else if (dataType === 'integer' || dataType === 'decimal') role = 'numerical';
    else if (dataType === 'date') role = 'temporal';
    else if (dataType === 'boolean') role = 'boolean';
    else if (dataType === 'categorical') role = 'categorical';
    else role = 'text';

    let numericStats: NumericStats | undefined;
    let outliers: OutlierSummary | undefined;
    if ((dataType === 'integer' || dataType === 'decimal') && validNumbers.length > 0) {
      const computed = computeNumericStats(validNumbers);
      numericStats = computed.stats;
      outliers = computed.outliers;
      numericValuesByCol.set(colName, parsedNumsPerRow);
      totalOutlierCells += outliers.count;
    }

    const inconsistencies: string[] = [];

    if ((dataType === 'integer' || dataType === 'decimal') && numericMatches < nonNullCount) {
      const badCount = nonNullCount - numericMatches;
      totalInconsistentCells += badCount;
      inconsistencies.push(
        `${badCount} non-numeric value(s) detected in numeric column (mixed types)`
      );
    }

    if (currencyFormattedCount > 0 && (dataType === 'integer' || dataType === 'decimal')) {
      inconsistencies.push(
        `${currencyFormattedCount} value(s) contain currency or percent symbols requiring numeric parsing`
      );
    }

    if (dataType === 'date' && dateFormats.size > 1) {
      inconsistencies.push(
        `Multiple date formats detected (${Array.from(dateFormats).join(', ')})`
      );
      totalInconsistentCells += Math.max(1, Math.floor(nonNullCount * 0.1));
    }

    if (dataType === 'date' && dateMatches < nonNullCount) {
      const invalidDates = nonNullCount - dateMatches;
      inconsistencies.push(`${invalidDates} unparseable date entry/entries`);
      totalInconsistentCells += invalidDates;
    }

    if (dataType === 'boolean' && uniqueCount > 2) {
      inconsistencies.push(
        `Inconsistent boolean representations (${Array.from(uniqueMap.keys()).slice(0, 5).join(', ')})`
      );
      totalInconsistentCells += Math.max(1, uniqueCount - 2);
    }

    let caseVariants = 0;
    caseFoldMap.forEach((variants) => {
      if (variants.size > 1) caseVariants++;
    });
    if (caseVariants > 0 && (dataType === 'categorical' || dataType === 'text')) {
      inconsistencies.push(
        `${caseVariants} category label(s) have inconsistent capitalization (e.g. "Retail" vs "retail")`
      );
      totalInconsistentCells += caseVariants;
    }

    if (whitespaceIssueCount > 0) {
      inconsistencies.push(`${whitespaceIssueCount} value(s) contain leading/trailing whitespace`);
      totalInconsistentCells += whitespaceIssueCount;
    }

    if (
      numericStats &&
      numericStats.min < 0 &&
      /(age|price|amount|revenue|sales|quantity|qty|tenure|income|balance|score|units|cost)/.test(
        lowerName
      ) &&
      !/(profit|margin|change|growth|diff|return)/.test(lowerName)
    ) {
      const negCount = validNumbers.filter((v) => v < 0).length;
      inconsistencies.push(
        `${negCount} unexpected negative value(s) in typically non-negative metric "${colName}"`
      );
      totalInconsistentCells += negCount;
    }

    const topValues: TopValueItem[] = Array.from(uniqueMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([value, count]) => ({
        value,
        count,
        percentage: nonNullCount > 0 ? roundTo((count / nonNullCount) * 100, 1) : 0,
      }));

    columns.push({
      name: colName,
      index: idx,
      dataType,
      role,
      totalCount: rowCount,
      nonNullCount,
      missingCount,
      missingPercentage,
      uniqueCount,
      uniquePercentage,
      isConstant,
      isPotentialId,
      numericStats,
      outliers,
      topValues,
      inconsistencies,
      sampleValues: normalizedStrings.slice(0, 5),
    });

    if (missingCount > 0) {
      qualityIssues.push({
        id: `missing-${colName}`,
        severity: missingPercentage >= 20 ? 'critical' : missingPercentage >= 5 ? 'warning' : 'info',
        category: 'missing_values',
        column: colName,
        summary: `${missingCount} missing value(s) (${missingPercentage}%)`,
        affectedCount: missingCount,
        affectedPercentage: missingPercentage,
        detail:
          missingPercentage >= 20
            ? 'High missingness may bias statistical estimates or require model-based/indicator imputation.'
            : 'Moderate/low missingness suitable for median, mean, or mode imputation.',
      });
    }

    if (isConstant) {
      qualityIssues.push({
        id: `const-${colName}`,
        severity: 'warning',
        category: 'constant_column',
        column: colName,
        summary: `Constant column (only ${uniqueCount} unique value)`,
        affectedCount: rowCount,
        affectedPercentage: 100,
        detail: 'Zero variance feature provides no predictive signal and should be excluded before modeling.',
      });
    }

    if (outliers && outliers.count > 0 && !isPotentialId) {
      qualityIssues.push({
        id: `outlier-${colName}`,
        severity: outliers.percentage >= 5 ? 'warning' : 'info',
        category: 'outliers',
        column: colName,
        summary: `${outliers.count} IQR outlier(s) detected (${outliers.percentage}%)`,
        affectedCount: outliers.count,
        affectedPercentage: outliers.percentage,
        detail: `Values outside [${outliers.lowerFence}, ${outliers.upperFence}] (e.g. ${outliers.sampleValues.slice(0, 3).join(', ')}).`,
      });
    }

    if (inconsistencies.length > 0) {
      qualityIssues.push({
        id: `inconsistent-${colName}`,
        severity: 'warning',
        category: 'inconsistent_data',
        column: colName,
        summary: inconsistencies[0],
        affectedCount: Math.max(1, whitespaceIssueCount + caseVariants),
        affectedPercentage: roundTo(
          (Math.max(1, whitespaceIssueCount + caseVariants) / rowCount) * 100,
          2
        ),
        detail: inconsistencies.join(' | '),
      });
    }
  });

  if (duplicateRowCount > 0) {
    qualityIssues.unshift({
      id: 'dup-rows',
      severity: duplicateRowPercentage >= 5 ? 'critical' : 'warning',
      category: 'duplicates',
      column: 'Dataset-wide',
      summary: `${duplicateRowCount} exact duplicate row(s) (${duplicateRowPercentage}%)`,
      affectedCount: duplicateRowCount,
      affectedPercentage: duplicateRowPercentage,
      detail: 'Duplicate records inflate sample weights and risk train/test leakage if not deduplicated.',
    });
  }

  // Compute Pearson correlations
  const numericCols = columns.filter(
    (c) => c.role === 'numerical' && !c.isConstant && numericValuesByCol.has(c.name)
  );
  const correlations: CorrelationPair[] = [];
  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const colA = numericCols[i].name;
      const colB = numericCols[j].name;
      const arrA = numericValuesByCol.get(colA)!;
      const arrB = numericValuesByCol.get(colB)!;
      const pairedA: number[] = [];
      const pairedB: number[] = [];
      for (let k = 0; k < rowCount; k++) {
        if (arrA[k] !== null && arrB[k] !== null) {
          pairedA.push(arrA[k]!);
          pairedB.push(arrB[k]!);
        }
      }
      const r = pearsonCorrelation(pairedA, pairedB);
      if (r !== null) {
        const absR = Math.abs(r);
        correlations.push({
          colA,
          colB,
          pearsonR: r,
          absR,
          strength: absR >= 0.7 ? 'strong' : absR >= 0.4 ? 'moderate' : 'weak',
        });
      }
    }
  }
  correlations.sort((a, b) => b.absR - a.absR);

  const multicollinearPairs = correlations.filter((c) => c.absR >= 0.75);

  // Target variable candidate analysis & class imbalance detection
  const targetCandidates: TargetCandidateSummary[] = [];
  const targetHintRegex =
    /(target|label|status|churn|default|fraud|outcome|returned|converted|revenue|sales|price|spend|score|amount|profit|risk)/i;

  for (const col of columns) {
    if (col.isConstant || col.isPotentialId || col.role === 'temporal' || col.role === 'text') {
      continue;
    }

    if ((col.role === 'boolean' || col.role === 'categorical') && col.uniqueCount >= 2 && col.uniqueCount <= 8) {
      const sortedTop = [...col.topValues].sort((a, b) => a.count - b.count);
      const minority = sortedTop[0];
      const majority = sortedTop[sortedTop.length - 1];
      const minorityPct = minority ? minority.percentage : 0;
      const ratio = minority && minority.count > 0 ? roundTo(majority.count / minority.count, 2) : 1;
      const isImbalanced = minorityPct < 25;

      const isPrioritized = targetHintRegex.test(col.name) || col.index === columns.length - 1 || col.uniqueCount === 2;
      if (isPrioritized) {
        targetCandidates.push({
          columnName: col.name,
          suggestedTask: col.uniqueCount === 2 ? 'Binary Classification' : 'Multi-Class Classification',
          uniqueClassesOrValues: col.uniqueCount,
          minorityClassName: minority?.value,
          minorityClassPercentage: minorityPct,
          isClassImbalanced: isImbalanced,
          imbalanceRatio: ratio,
          distributionNote: isImbalanced
            ? `Imbalanced classes: minority "${minority?.value}" is ${minorityPct}% (ratio ${ratio}:1); use stratified splits & PR-AUC/F1.`
            : `Balanced distribution across ${col.uniqueCount} classes (smallest class ${minorityPct}%).`,
        });
      }
    } else if (col.role === 'numerical' && col.numericStats && (targetHintRegex.test(col.name) || col.index === columns.length - 1)) {
      const skew = col.numericStats.skewness;
      targetCandidates.push({
        columnName: col.name,
        suggestedTask: 'Regression',
        uniqueClassesOrValues: col.uniqueCount,
        isClassImbalanced: false,
        distributionNote:
          Math.abs(skew) > 1
            ? `Continuous target with skewness ${skew} (consider log1p transform or tree-based/Huber loss).`
            : `Continuous target spanning [${col.numericStats.min}, ${col.numericStats.max}] (skewness ${skew}).`,
      });
    }
  }

  // Potential Data Leakage Signals
  const leakageSignals: LeakageSignal[] = [];
  for (const col of columns) {
    if (col.isPotentialId) {
      leakageSignals.push({
        column: col.name,
        severity: 'high',
        reason:
          'Unique identifier (100% cardinality). Including IDs causes memorization and severe overfitting/leakage.',
      });
    } else if (/(leak|post_|after_|settlement|cancellation_reason|churn_date|default_date|payout)/i.test(col.name)) {
      leakageSignals.push({
        column: col.name,
        severity: 'high',
        reason:
          'Column name indicates post-outcome or future information that may not exist at prediction time.',
      });
    }
  }
  for (const pair of correlations) {
    if (pair.absR >= 0.95) {
      leakageSignals.push({
        column: `${pair.colA} & ${pair.colB}`,
        severity: 'moderate',
        reason: `Near-deterministic correlation (r = ${pair.pearsonR}). Verify one feature is not a direct mathematical derivation of the target.`,
      });
    }
  }

  // Time dimension summary
  const temporalCols = columns.filter((c) => c.role === 'temporal');
  let timeDimensionSummary = 'No temporal/date columns detected; treat observations as cross-sectional.';
  if (temporalCols.length > 0) {
    const firstDateCol = temporalCols[0];
    const ts = dateTimestampsByCol.get(firstDateCol.name);
    if (ts && ts.length >= 2) {
      const minDate = new Date(Math.min(...ts)).toISOString().split('T')[0];
      const maxDate = new Date(Math.max(...ts)).toISOString().split('T')[0];
      const spanDays = Math.round((Math.max(...ts) - Math.min(...ts)) / (1000 * 60 * 60 * 24));
      timeDimensionSummary = `Temporal column(s): ${temporalCols.map((t) => t.name).join(', ')}. Range: ${minDate} to ${maxDate} (${spanDays} days). Use chronological train/test splits to prevent temporal leakage.`;
    } else {
      timeDimensionSummary = `Temporal column(s) detected: ${temporalCols.map((t) => t.name).join(', ')}.`;
    }
  }

  // Transparent Quality Score
  const totalCells = Math.max(1, rowCount * columnCount);
  const overallMissingPercentage = roundTo((totalMissingCells / totalCells) * 100, 2);
  const completenessScore = Math.max(0, roundTo(100 - overallMissingPercentage * 1.5, 1));
  const uniquenessScore = Math.max(0, roundTo(100 - duplicateRowPercentage * 2, 1));
  const inconsistencyRate = (totalInconsistentCells / totalCells) * 100;
  const consistencyScore = Math.max(0, roundTo(100 - inconsistencyRate * 3, 1));
  const outlierRate = (totalOutlierCells / totalCells) * 100;
  const constantPenalty = columns.filter((c) => c.isConstant).length * 4;
  const validityScore = Math.max(0, roundTo(100 - outlierRate * 1.5 - constantPenalty, 1));

  const overallScore = roundTo(
    completenessScore * 0.35 +
      uniquenessScore * 0.25 +
      consistencyScore * 0.2 +
      validityScore * 0.2,
    1
  );

  const ratingLabel: QualityScoreBreakdown['ratingLabel'] =
    overallScore >= 90
      ? 'Excellent'
      : overallScore >= 75
        ? 'Good'
        : overallScore >= 55
          ? 'Fair'
          : 'Needs Attention';

  const constantColumns = columns.filter((c) => c.isConstant).map((c) => c.name);
  const columnsWithOutliers = columns
    .filter((c) => c.outliers && c.outliers.count > 0 && !c.isPotentialId)
    .map((c) => c.name);
  const inconsistentColumns = columns
    .filter((c) => c.inconsistencies.length > 0)
    .map((c) => c.name);

  const missingCols = columns.filter((c) => c.missingCount > 0).map((c) => c.name);
  const numericFeatureCols = columns
    .filter((c) => c.role === 'numerical' && !c.isConstant)
    .map((c) => c.name);
  const categoricalCols = columns
    .filter((c) => (c.role === 'categorical' || c.role === 'boolean') && !c.isConstant)
    .map((c) => c.name);
  const temporalColNames = temporalCols.map((c) => c.name);
  const typeMismatchCols = columns
    .filter((c) =>
      c.inconsistencies.some(
        (msg) =>
          msg.includes('non-numeric') ||
          msg.includes('currency') ||
          msg.includes('boolean representations')
      )
    )
    .map((c) => c.name);

  const preprocessingPlan: PreprocessingRecommendation[] = [
    {
      id: 'prep-missing',
      technique: 'Missing Value Treatment',
      applicable: missingCols.length > 0,
      priority: missingCols.length > 0 ? 'high' : 'optional',
      targetColumns: missingCols,
      recommendedAction:
        missingCols.length > 0
          ? 'Impute numerical gaps with median (skew-robust) and categorical gaps with mode or an explicit "Missing" category; drop rows/columns only if missingness exceeds 40%.'
          : 'No missing values detected; retain standard null checks in production pipelines.',
      rationale:
        'Most ML estimators (Linear/Logistic Regression, SVM, K-Means) fail on NaN values, and naive row deletion reduces sample power or introduces selection bias.',
      cautionNote: 'Always fit imputation statistics on training folds only to prevent data leakage.',
    },
    {
      id: 'prep-duplicates',
      technique: 'Duplicate Removal',
      applicable: duplicateRowCount > 0,
      priority: duplicateRowCount > 0 ? 'high' : 'optional',
      targetColumns: duplicateRowCount > 0 ? ['All Columns (Row-Level)'] : [],
      recommendedAction:
        duplicateRowCount > 0
          ? `Deduplicate ${duplicateRowCount} exact duplicate record(s) while preserving the first occurrence.`
          : 'No exact duplicate records found.',
      rationale:
        'Duplicate records artificially overweight repeated observations, distort summary statistics, and leak identical samples across train/validation splits.',
      cautionNote: 'Confirm with domain stakeholders whether repeated transactions represent legitimate identical events.',
    },
    {
      id: 'prep-outliers',
      technique: 'Outlier Detection & Treatment',
      applicable: columnsWithOutliers.length > 0,
      priority: columnsWithOutliers.length > 0 ? 'medium' : 'optional',
      targetColumns: columnsWithOutliers,
      recommendedAction:
        columnsWithOutliers.length > 0
          ? 'Inspect extreme values for entry errors; apply Winsorization (1st/99th percentile capping) or log1p transformation for linear models, or retain for tree-based/anomaly models.'
          : 'No severe IQR outliers detected across numerical features.',
      rationale:
        'Extreme outliers disproportionately pull OLS regression slopes, inflate variance, and distort K-Means centroids.',
      cautionNote: 'Never remove valid extreme observations when performing fraud or anomaly detection.',
    },
    {
      id: 'prep-cleaning',
      technique: 'Data Cleaning',
      applicable: inconsistentColumns.length > 0 || constantColumns.length > 0,
      priority: inconsistentColumns.length > 0 || constantColumns.length > 0 ? 'high' : 'optional',
      targetColumns: Array.from(new Set([...inconsistentColumns, ...constantColumns])),
      recommendedAction:
        inconsistentColumns.length > 0 || constantColumns.length > 0
          ? 'Trim whitespace, standardize category capitalization, replace sentinel placeholders ("N/A", "-"), and drop zero-variance constant columns.'
          : 'String formatting and variance checks passed cleanly.',
      rationale:
        'Inconsistent casing ("Retail" vs "retail") fragments categorical groups and inflates feature dimensionality; constant columns add noise without information.',
      cautionNote: 'Keep a mapping log of normalized labels for downstream reporting consistency.',
    },
    {
      id: 'prep-norm',
      technique: 'Data Normalisation',
      applicable: numericFeatureCols.length > 0,
      priority: numericFeatureCols.length > 1 ? 'medium' : 'optional',
      targetColumns: numericFeatureCols,
      recommendedAction:
        numericFeatureCols.length > 0
          ? 'Apply Min-Max scaling [0, 1] when feeding bounded features into KNN, Neural Networks, or distance-weighted models.'
          : 'Not applicable without numerical features.',
      rationale:
        'Prevents large-magnitude columns (e.g. annual income or revenue) from dominating Euclidean distance metrics over smaller-scale ratios.',
      cautionNote: 'Min-Max normalisation is sensitive to outliers; apply outlier treatment first.',
    },
    {
      id: 'prep-std',
      technique: 'Data Standardisation',
      applicable: numericFeatureCols.length > 0,
      priority: numericFeatureCols.length > 1 ? 'medium' : 'optional',
      targetColumns: numericFeatureCols,
      recommendedAction:
        numericFeatureCols.length > 0
          ? 'Apply Z-score standardisation (mean = 0, std = 1) or RobustScaler (median/IQR) for Linear/Logistic Regression, SVM, PCA, and K-Means.'
          : 'Not applicable without numerical features.',
      rationale:
        'Ensures comparable feature variance for regularized optimization (L1/L2) and gradient-based convergence.',
      cautionNote: 'Tree-based algorithms (Random Forest, XGBoost) are scale-invariant and do not require standardisation.',
    },
    {
      id: 'prep-encoding',
      technique: 'Categorical Encoding',
      applicable: categoricalCols.length > 0,
      priority: categoricalCols.length > 0 ? 'high' : 'optional',
      targetColumns: categoricalCols,
      recommendedAction:
        categoricalCols.length > 0
          ? 'Use One-Hot Encoding for low-cardinality categories (<=10 levels) and Target/Frequency Encoding for high-cardinality nominal columns.'
          : 'No categorical or boolean features detected.',
      rationale:
        'Machine learning matrices require numeric representations without imposing false ordinal hierarchy on nominal labels.',
      cautionNote: 'Drop one dummy column (drop_first) for linear models to avoid multicollinearity.',
    },
    {
      id: 'prep-types',
      technique: 'Data Type Correction',
      applicable: typeMismatchCols.length > 0,
      priority: typeMismatchCols.length > 0 ? 'high' : 'optional',
      targetColumns: typeMismatchCols,
      recommendedAction:
        typeMismatchCols.length > 0
          ? 'Strip currency/percent symbols, coerce numeric strings to float/int, and unify boolean flags into canonical 0/1 values.'
          : 'All columns currently parse cleanly into consistent primitive types.',
      rationale:
        'Columns stored as raw text due to mixed symbols cannot participate in correlation, aggregation, or regression calculations.',
      cautionNote: 'Coercion failures should be logged into an audit column before imputation.',
    },
    {
      id: 'prep-dates',
      technique: 'Date Conversion',
      applicable: temporalColNames.length > 0,
      priority: temporalColNames.length > 0 ? 'high' : 'optional',
      targetColumns: temporalColNames,
      recommendedAction:
        temporalColNames.length > 0
          ? 'Parse date columns to canonical ISO-8601 datetime and derive calendar features (year, quarter, month, day_of_week, days_since_event).'
          : 'No date/timestamp columns detected in this sheet.',
      rationale:
        'Raw date strings cannot be modeled directly; extracting seasonality and recency unlocks time-series forecasting and behavioral trend analysis.',
      cautionNote: 'Sort chronologically before creating lag/rolling features and use time-based train/test splits.',
    },
  ];

  const previewRows = rawRows.slice(0, 20).map((row) => {
    const out: Record<string, string | number | boolean | null> = {};
    for (const h of headers) {
      out[h] = normalizeCellForPreview(row[h]);
    }
    return out;
  });

  const sampleIndices = new Set<number>();
  for (let i = 0; i < Math.min(5, rowCount); i++) sampleIndices.add(i);
  if (rowCount > 5) {
    const step = Math.max(1, Math.floor(rowCount / 3));
    for (let i = 5; i < rowCount && sampleIndices.size < 8; i += step) {
      sampleIndices.add(i);
    }
  }
  const sampleRowsForAI = Array.from(sampleIndices).map((idx) => {
    const row = rawRows[idx];
    const out: Record<string, string | number | boolean | null> = {};
    for (const h of headers) {
      out[h] = normalizeCellForPreview(row[h]);
    }
    return out;
  });

  return {
    fileName: meta.fileName,
    fileSizeBytes: meta.fileSizeBytes,
    fileFormat: meta.fileFormat,
    sheetNames: meta.sheetNames,
    activeSheet: meta.activeSheet,
    rowCount,
    columnCount,
    numericalCount: columns.filter((c) => c.role === 'numerical').length,
    categoricalCount: columns.filter((c) => c.role === 'categorical').length,
    temporalCount: columns.filter((c) => c.role === 'temporal').length,
    booleanCount: columns.filter((c) => c.role === 'boolean').length,
    textCount: columns.filter((c) => c.role === 'text').length,
    identifierCount: columns.filter((c) => c.role === 'identifier').length,
    totalMissingCells,
    overallMissingPercentage,
    duplicateRowCount,
    duplicateRowPercentage,
    constantColumns,
    columnsWithOutliers,
    inconsistentColumns,
    targetCandidates,
    leakageSignals,
    multicollinearPairs,
    timeDimensionSummary,
    columns,
    correlations,
    qualityIssues,
    qualityScore: {
      overallScore,
      completenessScore,
      uniquenessScore,
      consistencyScore,
      validityScore,
      ratingLabel,
    },
    preprocessingPlan,
    previewRows,
    sampleRowsForAI,
  };
}

export function buildCleanedDatasetCopy(
  rawRows: Record<string, unknown>[],
  profile: DatasetProfile
): {
  cleanedRows: Record<string, string | number | boolean | null>[];
  retainedHeaders: string[];
  summary: {
    removedDuplicates: number;
    removedConstantColumns: string[];
    imputedCells: number;
    standardizedStrings: number;
  };
} {
  const constantSet = new Set(profile.constantColumns);
  const retainedHeaders = profile.columns
    .filter((c) => !constantSet.has(c.name))
    .map((c) => c.name);

  const colMap = new Map(profile.columns.map((c) => [c.name, c]));

  let removedDuplicates = 0;
  let imputedCells = 0;
  let standardizedStrings = 0;

  const seenHashes = new Set<string>();
  const cleanedRows: Record<string, string | number | boolean | null>[] = [];

  for (const row of rawRows) {
    const hash = profile.columns
      .map((c) => {
        const v = row[c.name];
        return isMissingValue(v) ? '__MISSING__' : String(v).trim();
      })
      .join('||');

    if (seenHashes.has(hash)) {
      removedDuplicates++;
      continue;
    }
    seenHashes.add(hash);

    const out: Record<string, string | number | boolean | null> = {};
    for (const h of retainedHeaders) {
      const col = colMap.get(h)!;
      const val = row[h];

      if (isMissingValue(val)) {
        imputedCells++;
        if (col.numericStats) {
          out[h] = col.numericStats.median;
        } else if (col.topValues.length > 0) {
          out[h] = col.topValues[0].value;
        } else {
          out[h] = 'Unknown';
        }
        continue;
      }

      if (col.dataType === 'integer' || col.dataType === 'decimal') {
        const num = parseNumericCandidate(val);
        if (num !== null) {
          out[h] = num;
        } else if (col.numericStats) {
          imputedCells++;
          out[h] = col.numericStats.median;
        } else {
          out[h] = null;
        }
      } else if (col.dataType === 'boolean') {
        const s = String(val).trim().toLowerCase();
        out[h] = BOOLEAN_TRUE.has(s);
      } else if (val instanceof Date) {
        out[h] = val.toISOString().split('T')[0];
      } else {
        const rawStr = String(val);
        const trimmed = rawStr.trim();
        if (rawStr !== trimmed) standardizedStrings++;
        out[h] = trimmed;
      }
    }
    cleanedRows.push(out);
  }

  return {
    cleanedRows,
    retainedHeaders,
    summary: {
      removedDuplicates,
      removedConstantColumns: profile.constantColumns,
      imputedCells,
      standardizedStrings,
    },
  };
}
