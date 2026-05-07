/**
 * asyncStorage.js — DEPRECATED
 *
 * This file is kept only as a compatibility shim.
 * All data operations have been migrated to Realm via realmStorage.js.
 * Do NOT add new code here. Import from '../storage/realmStorage' instead.
 */

export {
  getStaffList,
  addStaff,
  updateStaff,
  deleteStaff,
  getAttendanceRecords,
  upsertAttendance,
  getAttendanceByMonth,
  getAttendanceByDate,
  getSiteList,
  addSite,
  updateSite,
  deleteSite,
  getSiteExpenses,
  saveSiteExpenses,
  getSchedules,
  getScheduleByDate,
  saveScheduleByDate,
} from './realmStorage';
