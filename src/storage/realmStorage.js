/**
 * realmStorage.js
 * Drop-in Realm replacement for all AsyncStorage data operations.
 *
 * Usage:  import { getStaffList, addStaff, ... } from '../storage/realmStorage';
 *
 * Every function that previously returned a plain JS array now reads from / writes
 * to Realm and returns a plain JS array (via toJSON-style mapping) so that the
 * rest of the app does not need to know it is talking to Realm.
 *
 * Thread safety: All writes are synchronous within realm.write() as required by Realm.
 * Reads are lazy Realm Result sets that we convert to plain arrays before returning.
 */

import Realm from 'realm';
import { realmConfig } from './realmConfig';

// ─── Singleton Realm instance ────────────────────────────────────────────────

let _realm = null;

/**
 * Returns the shared open Realm instance, opening it on first call.
 * Use this inside any storage function.
 */
export function getRealm() {
  if (!_realm || _realm.isClosed) {
    _realm = new Realm(realmConfig);
  }
  return _realm;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Convert a Realm object (or Results item) to a plain JS object. */
function toPlain(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/** Convert a Realm Results / list to a plain JS array. */
function toArray(results) {
  return Array.from(results).map(toPlain);
}

// ─── Staff ───────────────────────────────────────────────────────────────────

export function getStaffList() {
  const realm = getRealm();
  return toArray(realm.objects('Staff').sorted('name'));
}

export function addStaff(staff) {
  const realm = getRealm();
  realm.write(() => {
    realm.create('Staff', staff);
  });
  return getStaffList();
}

export function updateStaff(updatedStaff) {
  const realm = getRealm();
  realm.write(() => {
    // 'modified' mode updates existing object matching the primary key
    realm.create('Staff', updatedStaff, Realm.UpdateMode.Modified);
  });
  return getStaffList();
}

export function deleteStaff(id) {
  const realm = getRealm();
  realm.write(() => {
    const obj = realm.objectForPrimaryKey('Staff', id);
    if (obj) realm.delete(obj);
  });
  return getStaffList();
}

// ─── Attendance ───────────────────────────────────────────────────────────────

/**
 * Build the composite primary key for an attendance record.
 * @param {string} date   'YYYY-MM-DD'
 * @param {string} staffId
 */
function attendanceId(date, staffId) {
  return `${date}_${staffId}`;
}

/**
 * Convert an attendance record plain object to the Realm shape
 * (adds the _id composite key).
 */
function toAttendanceRealm(record) {
  return {
    _id: attendanceId(record.date, record.staffId),
    date: record.date ?? '',
    staffId: record.staffId ?? '',
    status: record.status ?? '',
    otHours: Number(record.otHours) || 0,
    taKm: Number(record.taKm) || 0,
    taRate: Number(record.taRate) || 0,
    siteName: record.siteName ?? '',
    advance: Number(record.advance) || 0,
    sitePurchaseAmount: Number(record.sitePurchaseAmount) || 0,
  };
}

export function getAttendanceRecords() {
  const realm = getRealm();
  return toArray(realm.objects('AttendanceRecord').sorted('date', true));
}

export function upsertAttendance(record) {
  const realm = getRealm();
  realm.write(() => {
    realm.create('AttendanceRecord', toAttendanceRealm(record), Realm.UpdateMode.Modified);
  });
  return getAttendanceRecords();
}

export function getAttendanceByMonth(year, month) {
  const realm = getRealm();
  // Match both padded and non-padded month formats to support legacy data.
  const paddedPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  const unpaddedPrefix = `${year}-${Number(month)}-`;
  const query = paddedPrefix === unpaddedPrefix
    ? realm.objects('AttendanceRecord').filtered('date BEGINSWITH $0', paddedPrefix)
    : realm.objects('AttendanceRecord').filtered('date BEGINSWITH $0 OR date BEGINSWITH $1', paddedPrefix, unpaddedPrefix);
  const results = query.sorted('date');
  return toArray(results);
}

export function getAttendanceByDate(date) {
  const realm = getRealm();
  const results = realm
    .objects('AttendanceRecord')
    .filtered('date == $0', date);
  return toArray(results);
}

// ─── Sites ────────────────────────────────────────────────────────────────────

export function getSiteList() {
  const realm = getRealm();
  return toArray(realm.objects('Site').sorted('siteName'));
}

export function addSite(site) {
  const realm = getRealm();
  realm.write(() => {
    realm.create('Site', site);
  });
  return getSiteList();
}

export function updateSite(updatedSite) {
  const realm = getRealm();
  realm.write(() => {
    realm.create('Site', updatedSite, Realm.UpdateMode.Modified);
  });
  return getSiteList();
}

export function deleteSite(id) {
  const realm = getRealm();
  realm.write(() => {
    const obj = realm.objectForPrimaryKey('Site', id);
    if (obj) realm.delete(obj);
  });
  return getSiteList();
}

// ─── Site Expenses ────────────────────────────────────────────────────────────

function toMonthKey(dateValue) {
  const text = String(dateValue || '').trim();
  const m = text.match(/^(\d{4})-(\d{1,2})/);
  if (!m) return '';
  return `${m[1]}-${String(Number(m[2])).padStart(2, '0')}`;
}

function toExpensePayload(siteId, month, source) {
  source = source || {};
  return {
    _id: expenseId(siteId, month),
    siteId,
    month,
    foodEntries: (source.foodEntries || []).map((e) => ({
      id: e.id ?? '',
      date: e.date ?? '',
      amount: Number(e.amount) || 0,
    })),
    transportEntries: (source.transportEntries || []).map((e) => ({
      id: e.id ?? '',
      date: e.date ?? '',
      amount: Number(e.amount) || 0,
    })),
    materialEntries: (source.materialEntries || []).map((e) => ({
      id: e.id ?? '',
      name: e.name ?? '',
      amount: Number(e.amount) || 0,
      qty: e.qty != null ? Number(e.qty) : null,
      rate: e.rate != null ? Number(e.rate) : null,
      date: e.date ?? '',
      isCredit: Boolean(e.isCredit),
    })),
    extraCosts: (source.extraCosts || []).map((e) => ({
      id: e.id ?? '',
      reason: e.reason ?? '',
      amount: Number(e.amount) || 0,
    })),
    materialReturns: (source.materialReturns || []).map((e) => ({
      id: e.id ?? '',
      name: e.name ?? '',
      amount: Number(e.amount) || 0,
      qty: e.qty != null ? Number(e.qty) : null,
      rate: e.rate != null ? Number(e.rate) : null,
      date: e.date ?? '',
    })),
    siteAdvances: (source.siteAdvances || []).map((e) => ({
      id: e.id ?? '',
      date: e.date ?? '',
      amount: Number(e.amount) || 0,
    })),
    shopPayments: (source.shopPayments || []).map((e) => ({
      id: e.id ?? '',
      date: e.date ?? '',
      amount: Number(e.amount) || 0,
    })),
  };
}

function collectLegacyExpenseMonths(source) {
  source = source || {};
  const months = new Set();
  const scan = (items) => {
    (items || []).forEach((entry) => {
      const month = toMonthKey(entry?.date);
      if (month) months.add(month);
    });
  };
  scan(source.foodEntries);
  scan(source.transportEntries);
  scan(source.materialEntries);
  scan(source.materialReturns);
  scan(source.siteAdvances);
  scan(source.shopPayments);
  return months;
}

function expenseId(siteId, month) {
  return `${siteId}_${month}`;
}

/**
 * Returns a plain JS expense object for the given site + month.
 * Creates an empty record in Realm if one doesn't exist yet.
 */
export function getSiteExpenses(siteId, month) {
  const realm = getRealm();
  const key = expenseId(siteId, month);
  const legacyKey = expenseId(siteId, 'all');
  let obj = realm.objectForPrimaryKey('SiteExpense', key);

  if (!obj) {
    // One-time migration from legacy "all" key to month key.
    const legacyObj = month !== 'all' ? realm.objectForPrimaryKey('SiteExpense', legacyKey) : null;
    const legacySeed = legacyObj ? toPlain(legacyObj) : null;
    const legacyMonths = collectLegacyExpenseMonths(legacySeed);
    const legacyMonth = legacyMonths.size === 1 ? Array.from(legacyMonths)[0] : '';
    const shouldSeedCurrentMonth = Boolean(
      legacySeed && (legacyMonths.size === 0 || legacyMonth === month)
    );

    realm.write(() => {
      if (legacyObj && legacyMonth && legacyMonth !== month) {
        const archivedKey = expenseId(siteId, legacyMonth);
        if (!realm.objectForPrimaryKey('SiteExpense', archivedKey)) {
          realm.create('SiteExpense', toExpensePayload(siteId, legacyMonth, legacySeed));
        }
      }

      obj = realm.create(
        'SiteExpense',
        toExpensePayload(siteId, month, shouldSeedCurrentMonth ? legacySeed : null)
      );

      if (legacyObj && legacyObj._id !== key) {
        realm.delete(legacyObj);
      }
    });

    // Re-fetch after write
    obj = realm.objectForPrimaryKey('SiteExpense', key);
  }
  return toPlain(obj);
}

/**
 * Save (replace) a full expense object.
 * Because Realm embedded lists must be written inside a write block,
 * we delete and recreate the embedded lists entirely on each save.
 */
export function saveSiteExpenses(expenses) {
  const realm = getRealm();
  realm.write(() => {
    realm.create(
      'SiteExpense',
      toExpensePayload(expenses.siteId, expenses.month, expenses),
      Realm.UpdateMode.All,
    );
  });
  return getSiteExpenses(expenses.siteId, expenses.month);
}

// ─── Schedules ────────────────────────────────────────────────────────────────

export function getSchedules() {
  const realm = getRealm();
  return toArray(realm.objects('Schedule').sorted('date', true));
}

export function getScheduleByDate(date) {
  const realm = getRealm();
  const obj = realm.objectForPrimaryKey('Schedule', date);
  if (!obj) {
    return { date, assignments: [] };
  }
  return toPlain(obj);
}

export function saveScheduleByDate(schedule) {
  const realm = getRealm();
  realm.write(() => {
    realm.create(
      'Schedule',
      {
        date: schedule.date,
        assignments: (schedule.assignments || []).map((a) => ({
          staffId: a.staffId ?? '',
          siteId: a.siteId ?? '',
        })),
      },
      Realm.UpdateMode.All,
    );
  });
  return getScheduleByDate(schedule.date);
}
