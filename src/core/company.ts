export const STATUSES = ['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation'] as const;
export type CompanyStatus = (typeof STATUSES)[number];

export interface Company {
  readonly companyNumber: string;
  readonly name: string;
  readonly oldName: string | null;
  readonly state: string;
  /** Calendar date in YYYY-MM-DD format; kept timezone-independent. */
  readonly incorporated: string;
  readonly paidUpCapitalInr: number;
  readonly status: CompanyStatus;
}
