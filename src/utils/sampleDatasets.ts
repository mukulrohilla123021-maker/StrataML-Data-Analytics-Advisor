import * as XLSX from 'xlsx';

export interface BenchmarkDatasetMeta {
  id: 'banking' | 'retail_excel' | 'customer';
  title: string;
  domain: string;
  fileName: string;
  formatLabel: string;
  description: string;
  buildBuffer: () => { buffer: ArrayBuffer; fileName: string; mimeType: string };
}

function stringToArrayBuffer(text: string): ArrayBuffer {
  const encoder = new TextEncoder();
  return encoder.encode(text).buffer;
}

function buildBankingCsvBuffer(): { buffer: ArrayBuffer; fileName: string; mimeType: string } {
  const purposes = ['Debt Consolidation', 'Home Improvement', 'Small Business', 'Auto', 'home improvement', 'Education'];
  const ownerships = ['Mortgage', 'Rent', 'Own'];
  const regions = ['Northeast', 'Midwest', 'West', 'South'];

  const header = [
    'loan_id',
    'application_date',
    'applicant_age',
    'annual_income',
    'credit_score',
    'loan_amount',
    'debt_to_income',
    'employment_years',
    'loan_purpose',
    'home_ownership',
    'region',
    'currency_code',
    'default_status',
  ];

  const rows: string[][] = [header];

  for (let i = 1; i <= 84; i++) {
    const id = `LN-${1000 + i}`;
    const month = String(((i - 1) % 12) + 1).padStart(2, '0');
    const day = String(((i * 3) % 27) + 1).padStart(2, '0');
    const date = `2025-${month}-${day}`;

    const baseAge = 23 + ((i * 7) % 41);
    const income = 34000 + ((i * 4123) % 145000);
    const creditScore = 540 + ((i * 19) % 290);
    const loanAmount = 5000 + ((i * 1850) % 42000);
    const dti = Number((0.12 + ((i * 13) % 42) / 100).toFixed(2));
    const empYears = (i * 3) % 22;

    const purpose = purposes[i % purposes.length];
    const ownership = ownerships[i % ownerships.length];
    const region = regions[i % regions.length];

    // Higher risk when low credit score, high DTI, or lower income
    const riskScore =
      (creditScore < 640 ? 2 : 0) +
      (dti > 0.36 ? 2 : 0) +
      (loanAmount / income > 0.4 ? 1 : 0) +
      (empYears < 2 ? 1 : 0);
    const defaulted = riskScore >= 3 ? '1' : '0';

    // Inject realistic data quality issues for profiling & preprocessing tests
    const ageCell = i === 14 ? '' : i === 51 ? '94' : String(baseAge);
    const incomeCell = i === 9 || i === 33 || i === 67 ? 'N/A' : i === 44 ? '820000' : String(income);
    const creditCell = i === 22 || i === 58 ? '' : String(creditScore);
    const empCell = i === 19 ? '-1' : String(empYears);

    rows.push([
      id,
      date,
      ageCell,
      incomeCell,
      creditCell,
      String(loanAmount),
      String(dti),
      empCell,
      i % 17 === 0 ? ` ${purpose} ` : purpose,
      ownership,
      region,
      'USD', // constant column
      defaulted,
    ]);
  }

  // Inject 2 exact duplicate rows
  rows.push([...rows[5]]);
  rows.push([...rows[12]]);

  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  return {
    buffer: stringToArrayBuffer(csv),
    fileName: 'banking_credit_risk.csv',
    mimeType: 'text/csv',
  };
}

function buildRetailExcelBuffer(): { buffer: ArrayBuffer; fileName: string; mimeType: string } {
  const categories = ['Electronics', 'Apparel', 'Home & Kitchen', 'Sports', 'Beauty'];
  const regions = ['North', 'South', 'East', 'West'];
  const payments = ['Credit Card', 'UPI / Wallet', 'Debit Card', 'Cash'];

  const txData: (string | number | boolean | null)[][] = [
    [
      'transaction_id',
      'order_date',
      'store_region',
      'product_category',
      'units_sold',
      'unit_price',
      'discount_pct',
      'total_revenue',
      'payment_method',
      'is_returned',
    ],
  ];

  for (let i = 1; i <= 88; i++) {
    const month = String(((i - 1) % 12) + 1).padStart(2, '0');
    const day = String(((i * 5) % 27) + 1).padStart(2, '0');
    const orderDate = `2025-${month}-${day}`;
    const region = regions[i % regions.length];
    const cat = categories[i % categories.length];
    const units = i === 60 ? 48 : 1 + (i % 9);
    const basePrice =
      cat === 'Electronics'
        ? 220 + ((i * 37) % 580)
        : cat === 'Home & Kitchen'
          ? 45 + ((i * 19) % 160)
          : 22 + ((i * 13) % 95);
    const discount = i === 7 || i === 29 || i === 52 ? null : (i % 5) * 5;
    const effDiscount = discount ?? 0;
    const revenue = Number((units * basePrice * (1 - effDiscount / 100)).toFixed(2));
    const payment = payments[i % payments.length];
    const returned = i % 11 === 0 ? 'Yes' : 'No';

    txData.push([
      `TX-${5000 + i}`,
      orderDate,
      region,
      i === 18 ? 'electronics' : cat,
      units,
      basePrice,
      discount,
      revenue,
      payment,
      returned,
    ]);
  }

  // Duplicate row
  txData.push([...txData[4]]);

  const targetsData: (string | number | null)[][] = [
    ['month_start', 'store_region', 'marketing_spend', 'footfall_count', 'revenue_target', 'actual_revenue'],
  ];

  for (let m = 1; m <= 12; m++) {
    const monthStr = `2025-${String(m).padStart(2, '0')}-01`;
    for (const region of regions.slice(0, 2)) {
      const mkt = 4200 + m * 310 + (region === 'North' ? 600 : 200);
      const footfall = 1200 + m * 85 + (region === 'North' ? 240 : 110);
      const target = 38000 + m * 1500;
      const actual = Math.round(target * (0.91 + ((m % 5) * 0.04)));
      targetsData.push([monthStr, region, mkt, footfall, target, actual]);
    }
  }

  const wb = XLSX.utils.book_new();
  const wsTx = XLSX.utils.aoa_to_sheet(txData);
  const wsTargets = XLSX.utils.aoa_to_sheet(targetsData);
  XLSX.utils.book_append_sheet(wb, wsTx, 'Daily_Transactions');
  XLSX.utils.book_append_sheet(wb, wsTargets, 'Monthly_Store_Targets');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return {
    buffer: out,
    fileName: 'retail_sales_operations.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

function buildCustomerChurnCsvBuffer(): { buffer: ArrayBuffer; fileName: string; mimeType: string } {
  const tiers = ['Starter', 'Growth', 'Enterprise'];
  const contracts = ['Month-to-Month', 'Annual', 'Two-Year'];

  const header = [
    'customer_id',
    'signup_date',
    'tenure_months',
    'monthly_charges',
    'total_spend',
    'support_tickets',
    'avg_weekly_logins',
    'subscription_tier',
    'contract_type',
    'autopay_enabled',
    'nps_score',
    'churned',
  ];

  const rows: string[][] = [header];

  for (let i = 1; i <= 78; i++) {
    const cid = `CUST-${3000 + i}`;
    const year = 2022 + (i % 4);
    const month = String(((i * 2) % 12) + 1).padStart(2, '0');
    const signup = `${year}-${month}-15`;

    const tenure = 1 + ((i * 5) % 48);
    const tier = tiers[i % tiers.length];
    const contract = contracts[i % contracts.length];
    const monthly =
      tier === 'Enterprise'
        ? 185 + ((i * 11) % 90)
        : tier === 'Growth'
          ? 75 + ((i * 7) % 45)
          : 25 + ((i * 5) % 25);
    const totalSpend = Number((tenure * monthly * (0.94 + (i % 7) * 0.02)).toFixed(2));
    const tickets = i === 38 ? 24 : (i * 3) % 8;
    const logins = Number((1.5 + ((i * 7) % 18) / 2).toFixed(1));
    const autopay = i % 3 === 0 ? 'false' : 'true';
    const nps = 3 + ((i * 3) % 8);

    const churnRisk =
      (contract === 'Month-to-Month' ? 2 : 0) +
      (tickets >= 5 ? 2 : 0) +
      (tenure < 8 ? 1 : 0) +
      (logins < 3.5 ? 1 : 0);
    const churned = churnRisk >= 3 ? 'Yes' : 'No';

    rows.push([
      cid,
      signup,
      String(tenure),
      i === 11 || i === 49 ? '' : String(monthly),
      String(totalSpend),
      String(tickets),
      String(logins),
      tier,
      contract,
      autopay,
      i === 6 || i === 25 || i === 61 ? 'N/A' : String(nps),
      churned,
    ]);
  }

  rows.push([...rows[9]]);

  const csv = rows.map((r) => r.join(',')).join('\n');
  return {
    buffer: stringToArrayBuffer(csv),
    fileName: 'customer_churn_crm.csv',
    mimeType: 'text/csv',
  };
}

export const BENCHMARK_DATASETS: BenchmarkDatasetMeta[] = [
  {
    id: 'banking',
    title: 'Banking & Credit Risk',
    domain: 'Banking & Finance',
    fileName: 'banking_credit_risk.csv',
    formatLabel: 'CSV · 86 rows × 13 cols',
    description:
      'Loan applications with credit scores, DTI ratios, income outliers, missing entries, constant currency column, and binary default target.',
    buildBuffer: buildBankingCsvBuffer,
  },
  {
    id: 'retail_excel',
    title: 'Retail Sales & Store Targets',
    domain: 'Retail & Sales',
    fileName: 'retail_sales_operations.xlsx',
    formatLabel: 'Excel (.xlsx) · 2 Sheets',
    description:
      'Multi-sheet Excel workbook containing daily transaction line items and monthly store revenue targets for forecasting and basket/trend analysis.',
    buildBuffer: buildRetailExcelBuffer,
  },
  {
    id: 'customer',
    title: 'Customer Churn & Engagement',
    domain: 'CRM & SaaS Retention',
    fileName: 'customer_churn_crm.csv',
    formatLabel: 'CSV · 79 rows × 12 cols',
    description:
      'Subscription accounts with tenure, monthly charges, support ticket spikes, NPS scores, contract type, and customer churn labels.',
    buildBuffer: buildCustomerChurnCsvBuffer,
  },
];
