import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  STAFF: '@sitetrack_staff',
  ATTENDANCE: '@sitetrack_attendance',
  SITES: '@sitetrack_sites',
  EXPENSES: '@sitetrack_expenses',
};

// ─── Generic helpers ───

async function getItem(key) {
  const json = await AsyncStorage.getItem(key);
  return json ? JSON.parse(json) : [];
}

async function setItem(key, data) {
  await AsyncStorage.setItem(key, JSON.stringify(data));
}

// ─── Staff ───

export async function getStaffList() {
  return getItem(KEYS.STAFF);
}

export async function saveStaffList(list) {
  return setItem(KEYS.STAFF, list);
}

export async function addStaff(staff) {
  const list = await getStaffList();
  list.push(staff);
  await saveStaffList(list);
  return list;
}

export async function updateStaff(updatedStaff) {
  let list = await getStaffList();
  list = list.map((s) => (s.id === updatedStaff.id ? updatedStaff : s));
  await saveStaffList(list);
  return list;
}

export async function deleteStaff(id) {
  let list = await getStaffList();
  list = list.filter((s) => s.id !== id);
  await saveStaffList(list);
  return list;
}

// ─── Attendance ───
// Stored as: { date: 'YYYY-MM-DD', staffId, status, otHours, taKm, taRate }

export async function getAttendanceRecords() {
  return getItem(KEYS.ATTENDANCE);
}

export async function saveAttendanceRecords(records) {
  return setItem(KEYS.ATTENDANCE, records);
}

export async function upsertAttendance(record) {
  let records = await getAttendanceRecords();
  const idx = records.findIndex(
    (r) => r.date === record.date && r.staffId === record.staffId
  );
  if (idx >= 0) {
    records[idx] = record;
  } else {
    records.push(record);
  }
  await saveAttendanceRecords(records);
  return records;
}

export async function getAttendanceByMonth(year, month) {
  const records = await getAttendanceRecords();
  return records.filter((r) => {
    const d = new Date(r.date);
    return d.getFullYear() === year && d.getMonth() + 1 === month;
  });
}

export async function getAttendanceByDate(date) {
  const records = await getAttendanceRecords();
  return records.filter((r) => r.date === date);
}

// ─── Sites ───

export async function getSiteList() {
  return getItem(KEYS.SITES);
}

export async function saveSiteList(list) {
  return setItem(KEYS.SITES, list);
}

export async function addSite(site) {
  const list = await getSiteList();
  list.push(site);
  await saveSiteList(list);
  return list;
}

export async function updateSite(updatedSite) {
  let list = await getSiteList();
  list = list.map((s) => (s.siteId === updatedSite.siteId ? updatedSite : s));
  await saveSiteList(list);
  return list;
}

export async function deleteSite(id) {
  let list = await getSiteList();
  list = list.filter((s) => s.siteId !== id);
  await saveSiteList(list);
  return list;
}

// ─── Site Monthly Expenses (food, materials, extra costs) ───

export async function getAllExpenses() {
  return getItem(KEYS.EXPENSES);
}

export async function saveAllExpenses(data) {
  return setItem(KEYS.EXPENSES, data);
}

function expenseKey(siteId, month) {
  return `${siteId}_${month}`;
}

export async function getSiteExpenses(siteId, month) {
  const all = await getAllExpenses();
  const key = expenseKey(siteId, month);
  return all.find((e) => e.key === key) || {
    key,
    siteId,
    month,
    foodEntries: [],
    materialEntries: [],
    extraCosts: [],
  };
}

export async function saveSiteExpenses(expenses) {
  let all = await getAllExpenses();
  const idx = all.findIndex((e) => e.key === expenses.key);
  if (idx >= 0) {
    all[idx] = expenses;
  } else {
    all.push(expenses);
  }
  await saveAllExpenses(all);
  return expenses;
}
