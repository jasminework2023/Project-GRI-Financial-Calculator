/**
 * GRI Financial Calculator berdiri sendiri (tanpa login / Google Sheet),
 * jadi tidak ada data akun. Kalkulator memakai angka yang diisi pengguna.
 * Bentuk data sama dengan useFinanceData di Personal Wealth Planner supaya
 * FinancialCalculator.tsx bisa dipakai apa adanya.
 */
export function useFinanceData() {
  return {
    isRealData: false,
    month: "",
    totalIncome: 0,
    totalExpense: 0,
    totalSaving: 0,
    byCategory: [] as any[],
    assets: { liquidAssets: [] as any[], investmentAssets: [] as any[] },
  };
}
