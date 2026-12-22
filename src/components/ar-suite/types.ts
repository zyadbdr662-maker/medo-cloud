export type ArRiskGrade = "A" | "B" | "C" | "D" | "UNCLASSIFIED";
export type ArCurrency = "YER" | "SAR" | "USD";
export type ArSettlementType =
  | "CASH_PAYMENT"
  | "SETTLEMENT_DISCOUNT"
  | "BARTER"
  | "DOUBTFUL_DEBT"
  | "WRITE_OFF";
export type BarterAssetType =
  | "VEHICLE"
  | "REAL_ESTATE_SHARE"
  | "CROP"
  | "INVENTORY_RETURN";
export type WhatsAppTemplateKey =
  | "FIRM_REMINDER"
  | "CONDITIONAL_SCHEDULE"
  | "BARTER_OFFER"
  | "CASH_DISCOUNT"
  | "FINAL_NOTICE";

export interface CustomerArRecord {
  id: string;
  tenant_slug: string;
  branch_id: string | null;
  customer_code: string;
  name_ar: string;
  name_en: string;
  phone_raw: string;
  phone_normalized: string | null;
  address: string;
  credit_limit: number;
  opening_balance: number;
  current_balance: number;
  currency: string;
  is_credit_blocked: boolean;
  risk_grade: ArRiskGrade;
  days_overdue: number;
  source_batch: string;
  notes: string;
  created_at?: string;
  updated_at?: string;
}

export interface CollectionCaseRecord {
  id: string;
  tenant_slug: string;
  branch_id: string | null;
  customer_id: string;
  risk_grade: ArRiskGrade;
  days_overdue: number;
  outstanding_amount: number;
  follow_up_date: string | null;
  last_message_template: WhatsAppTemplateKey | null;
  last_contact_at: string | null;
  case_status: "OPEN" | "PROMISED" | "BARTER_PENDING" | "DOUBTFUL" | "CLOSED" | "WRITTEN_OFF";
  notes: string;
  updated_at?: string;
}

export interface BarterSettlementRecord {
  id: string;
  tenant_slug: string;
  branch_id: string | null;
  customer_id: string;
  asset_type: BarterAssetType;
  asset_description: string;
  fair_value: number;
  currency: ArCurrency;
  exchange_rate: number;
  yer_equivalent: number;
  status: "DRAFT" | "APPROVED" | "POSTED" | "REJECTED";
  posted_by: string | null;
  created_at: string;
}

export interface ArRecoveryLedgerRecord {
  id: string;
  tenant_slug: string;
  branch_id: string | null;
  customer_id: string;
  entry_ref: string;
  settlement_type: ArSettlementType;
  debit_account_code: string;
  credit_account_code: string;
  debit_amount: number;
  credit_amount: number;
  discount_percent: number;
  currency: ArCurrency;
  exchange_rate: number;
  barter_settlement_id: string | null;
  notes: string;
  posted_by: string | null;
  created_at: string;
}

export interface AiIncomeBridgeRecord {
  id: string;
  tenant_slug: string;
  branch_id: string | null;
  profit_center_code: string;
  entry_title: string;
  gross_amount: number;
  currency: ArCurrency;
  debt_repayment_50: number;
  energy_internet_20: number;
  emergency_reserve_20: number;
  growth_marketing_10: number;
  notes: string;
  created_by: string | null;
  created_at: string;
}

export interface ParsedArCustomerRow {
  rowNumber: number;
  customer_code: string;
  name_ar: string;
  name_en: string;
  phone_raw: string;
  phone_normalized: string | null;
  address: string;
  credit_limit: number;
  opening_balance: number;
  risk_grade: ArRiskGrade;
  days_overdue: number;
  isDuplicate: boolean;
  duplicateReason?: string;
}

export interface ArImportQualityReport {
  fileName: string;
  detectedFormat: "MOTHER_AR" | "TEMPLATE_EN" | "MIXED";
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  missingPhoneRows: number;
  missingEnglishNameRows: number;
  missingAddressRows: number;
  positiveCount: number;
  positiveSum: number;
  negativeCount: number;
  negativeSum: number;
  zeroCount: number;
  netBalance: number;
  errors: string[];
  benchmarkCheck: {
    matchesExpectedCount1335: boolean;
    matchesExpectedNet15677344: boolean;
    matchesExpectedNegative40: boolean;
    expectedCount: number;
    expectedNet: number;
    expectedNegativeCount: number;
  };
}
