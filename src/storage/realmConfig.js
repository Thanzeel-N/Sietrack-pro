/**
 * realmConfig.js
 * Realm database schemas and singleton instance for SiteTrack Pro.
 *
 * Schema overview:
 *  Staff             – staff members
 *  Site              – construction sites (assignedStaff is a list of staff ID strings)
 *  AttendanceRecord  – one record per (date, staffId) pair
 *  SiteExpense       – per-site expense container (linked embedded entry lists)
 *  FoodEntry         – embedded: food cost entry for a site
 *  TransportEntry    – embedded: transport cost entry for a site
 *  MaterialEntry     – embedded: material purchase entry for a site
 *  ExtraCost         – embedded: miscellaneous cost entry for a site
 *  MaterialReturn    – embedded: material return (credit) entry for a site
 *  SiteAdvance       – embedded: advance payment received for a site
 *  ShopPayment       – embedded: payment made to a shop/supplier
 *  Schedule          – per-date schedule container
 *  ScheduleAssignment– embedded: one staffId→siteId assignment per schedule
 */

import Realm from 'realm';

// ─── Embedded entry schemas ─────────────────────────────────────────────────

class FoodEntry extends Realm.Object {
  static schema = {
    name: 'FoodEntry',
    embedded: true,
    properties: {
      id: 'string',
      date: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
    },
  };
}

class TransportEntry extends Realm.Object {
  static schema = {
    name: 'TransportEntry',
    embedded: true,
    properties: {
      id: 'string',
      date: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
    },
  };
}

class MaterialEntry extends Realm.Object {
  static schema = {
    name: 'MaterialEntry',
    embedded: true,
    properties: {
      id: 'string',
      name: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
      qty: 'double?',
      rate: 'double?',
      date: { type: 'string', default: '' },
      isCredit: { type: 'bool', default: false },
    },
  };
}

class ExtraCost extends Realm.Object {
  static schema = {
    name: 'ExtraCost',
    embedded: true,
    properties: {
      id: 'string',
      reason: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
    },
  };
}

class MaterialReturn extends Realm.Object {
  static schema = {
    name: 'MaterialReturn',
    embedded: true,
    properties: {
      id: 'string',
      name: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
      qty: 'double?',
      rate: 'double?',
      date: { type: 'string', default: '' },
    },
  };
}

class SiteAdvanceEntry extends Realm.Object {
  static schema = {
    name: 'SiteAdvanceEntry',
    embedded: true,
    properties: {
      id: 'string',
      date: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
    },
  };
}

class ShopPayment extends Realm.Object {
  static schema = {
    name: 'ShopPayment',
    embedded: true,
    properties: {
      id: 'string',
      date: { type: 'string', default: '' },
      amount: { type: 'double', default: 0 },
    },
  };
}

class ScheduleAssignment extends Realm.Object {
  static schema = {
    name: 'ScheduleAssignment',
    embedded: true,
    properties: {
      staffId: 'string',
      siteId: 'string',
    },
  };
}

// ─── Top-level schemas ──────────────────────────────────────────────────────

class Staff extends Realm.Object {
  static schema = {
    name: 'Staff',
    primaryKey: 'id',
    properties: {
      id: 'string',
      name: 'string',
      phone: { type: 'string', default: '' },
      dailySalary: { type: 'double', default: 0 },
    },
  };
}

class Site extends Realm.Object {
  static schema = {
    name: 'Site',
    primaryKey: 'siteId',
    properties: {
      siteId: 'string',
      siteName: 'string',
      startDate: { type: 'string', default: '' },
      endDate: { type: 'string', default: '' },
      /** List of staff IDs (strings) assigned to this site */
      assignedStaff: { type: 'list', objectType: 'string' },
      transportAllowance: { type: 'double', default: 0 },
      siteKm: { type: 'double', default: 0 },
      siteDefaultTaRate: { type: 'double', default: 0 },
      quotationAmount: { type: 'double', default: 0 },
      isFinished: { type: 'bool', default: false },
      isClosed: { type: 'bool', default: false },
      finishedDate: { type: 'string', default: '' },
    },
  };
}

class AttendanceRecord extends Realm.Object {
  static schema = {
    name: 'AttendanceRecord',
    /** Composite primary key: "YYYY-MM-DD_staffId" */
    primaryKey: '_id',
    properties: {
      _id: 'string',
      date: 'string',
      staffId: 'string',
      status: { type: 'string', default: '' },
      otHours: { type: 'double', default: 0 },
      taKm: { type: 'double', default: 0 },
      taRate: { type: 'double', default: 0 },
      siteName: { type: 'string', default: '' },
      advance: { type: 'double', default: 0 },
      sitePurchaseAmount: { type: 'double', default: 0 },
    },
  };
}

class SiteExpense extends Realm.Object {
  static schema = {
    name: 'SiteExpense',
    /** Primary key: "siteId_month" e.g. "abc123_all" */
    primaryKey: '_id',
    properties: {
      _id: 'string',
      siteId: 'string',
      month: { type: 'string', default: 'all' },
      foodEntries: { type: 'list', objectType: 'FoodEntry' },
      transportEntries: { type: 'list', objectType: 'TransportEntry' },
      materialEntries: { type: 'list', objectType: 'MaterialEntry' },
      extraCosts: { type: 'list', objectType: 'ExtraCost' },
      materialReturns: { type: 'list', objectType: 'MaterialReturn' },
      siteAdvances: { type: 'list', objectType: 'SiteAdvanceEntry' },
      shopPayments: { type: 'list', objectType: 'ShopPayment' },
    },
  };
}

class Schedule extends Realm.Object {
  static schema = {
    name: 'Schedule',
    primaryKey: 'date',
    properties: {
      date: 'string',
      assignments: { type: 'list', objectType: 'ScheduleAssignment' },
    },
  };
}

// ─── Realm configuration ────────────────────────────────────────────────────

export const realmConfig = {
  schema: [
    // Embedded types must be listed before any schema that references them
    FoodEntry,
    TransportEntry,
    MaterialEntry,
    ExtraCost,
    MaterialReturn,
    SiteAdvanceEntry,
    ShopPayment,
    ScheduleAssignment,
    // Top-level
    Staff,
    Site,
    AttendanceRecord,
    SiteExpense,
    Schedule,
  ],
  schemaVersion: 2,
  // Migration handles any schema changes (property type changes, removed/optional fields).
  // No data transformation needed — Realm just needs permission to update the schema on disk.
  migration: () => {},
};

// ─── Export schema classes for use in hooks ─────────────────────────────────
export {
  Staff,
  Site,
  AttendanceRecord,
  SiteExpense,
  Schedule,
};
