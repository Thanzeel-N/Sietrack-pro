/**
 * SiteTrack Pro – Calculation Utilities
 *
 * Pure functions used across the app for salary, OT, TA, and site bill math.
 */

/**
 * Full daily salary for a Present day.
 * @param {number} dailySalary
 * @returns {number}
 */
export function calculateDailySalary(dailySalary) {
  return Number(dailySalary) || 0;
}

/**
 * Half-day salary (50 %).
 * @param {number} dailySalary
 * @returns {number}
 */
export function calculateHalfDaySalary(dailySalary) {
  return (Number(dailySalary) || 0) / 2;
}

/**
 * Overtime pay.
 * Formula: otHours × (dailySalary / 8)
 * @param {number} dailySalary
 * @param {number} otHours
 * @returns {number}
 */
export function calculateOTPay(dailySalary, otHours) {
  if (!otHours || otHours <= 0) return 0;
  return Number(otHours) * ((Number(dailySalary) || 0) / 8);
}

/**
 * Travel Allowance.
 * Formula: km × rate
 * @param {number} km
 * @param {number} rate – one of 3 | 3.5 | 4
 * @returns {number}
 */
export function calculateTravelAllowance(km, rate) {
  if (!km || km <= 0) return 0;
  return Number(km) * (Number(rate) || 0);
}

/**
 * Compute pay for a single attendance record.
 * @param {{ status: string, otHours: number, taKm: number, taRate: number }} record
 * @param {number} dailySalary
 * @returns {{ basePay: number, otPay: number, taPay: number, total: number }}
 */
export function calculateRecordPay(record, dailySalary) {
  let basePay = 0;
  if (record.status === 'Present') basePay = calculateDailySalary(dailySalary);
  else if (record.status === 'Half Day') basePay = calculateHalfDaySalary(dailySalary);

  const otPay = calculateOTPay(dailySalary, record.otHours || 0);
  const taPay = calculateTravelAllowance(record.taKm || 0, record.taRate || 0);
  const purchasePay = parseFloat(record.sitePurchaseAmount) || 0;

  return { basePay, otPay, taPay, purchasePay, total: basePay + otPay + taPay + purchasePay };
}

/**
 * Monthly salary for a single staff member given their attendance records for the month.
 * @param {number} dailySalary
 * @param {Array} records – attendance records for the month
 * @returns {{ presentDays, halfDays, absentDays, totalBase, totalOT, totalTA, totalAdvance, totalSalary, totalOTHours }}
 */
export function calculateStaffMonthlySalary(dailySalary, records) {
  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let totalBase = 0;
  let totalOT = 0;
  let totalTA = 0;
  let totalOTHours = 0;
  let totalAdvance = 0;
  let totalSitePurchase = 0;
  let totalKm = 0;

  records.forEach((r) => {
    const pay = calculateRecordPay(r, dailySalary);
    totalBase += pay.basePay;
    totalOT += pay.otPay;
    totalTA += pay.taPay;
    totalOTHours += r.otHours || 0;
    totalAdvance += Number(r.advance) || 0;
    totalSitePurchase += Number(r.sitePurchaseAmount) || 0;
    totalKm += Number(r.taKm) || 0;

    if (r.status === 'Present') presentDays++;
    else if (r.status === 'Half Day') halfDays++;
    else absentDays++;
  });

  return {
    presentDays,
    halfDays,
    absentDays,
    totalBase,
    totalOT,
    totalOTHours,
    totalTA,
    totalKm,
    totalAdvance,
    totalSitePurchase,
    totalSalary: totalBase + totalOT + totalTA + totalSitePurchase - totalAdvance,
  };
}

/**
 * Calculate total bill for a site.
 * @param {object} params
 * @param {number} params.staffSalary   – sum of all assigned staff salaries (base + half)
 * @param {number} params.otPay         – total OT pay
 * @param {number} params.travelAllowance
 * @param {number} params.foodAllowance
 * @param {number} params.transportAllowance
 * @param {number} params.materialCost
 * @returns {number}
 */
export function calculateSiteBill({
  staffSalary = 0,
  otPay = 0,
  travelAllowance = 0,
  foodAllowance = 0,
  transportAllowance = 0,
  materialCost = 0,
  extraCosts = 0,
  materialReturn = 0,
}) {
  return staffSalary + otPay + travelAllowance + foodAllowance + transportAllowance + materialCost + extraCosts - materialReturn;
}

/**
 * Format a number as Indian-style currency string.
 */
export function formatCurrency(n) {
  return '₹ ' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

/**
 * Get today's date as YYYY-MM-DD.
 */
export function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Generate a simple UUID v4.
 */
export function generateId() {
  return 'xxxx-xxxx-xxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16)
  );
}

/**
 * Count working days between two dates (excluding Fridays — Gulf weekend).
 * If endDate is empty, counts up to today or end of month.
 */
export function countWorkingDays(startDate, endDate) {
  if (!startDate) return 0;
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  let count = 0;
  const current = new Date(start);
  while (current <= end) {
    const day = current.getDay(); // 5 = Friday
    if (day !== 5) count++;
    current.setDate(current.getDate() + 1);
  }
  return count;
}

/**
 * Build daily staff count from attendance records for a given site's staff.
 * Returns array of { date, staffCount }.
 */
export function buildDailyStaffCounts(records, assignedStaffIds, siteName, startDate) {
  const dateMap = {};
  records.forEach((r) => {
    if (!assignedStaffIds.includes(r.staffId)) return;
    if (siteName && r.siteName !== siteName) return;
    if (startDate && r.date < startDate) return;
    if (r.status === 'Present' || r.status === 'Half Day') {
      dateMap[r.date] = (dateMap[r.date] || 0) + 1;
    }
  });
  return Object.entries(dateMap)
    .map(([date, staffCount]) => ({ date, staffCount }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
