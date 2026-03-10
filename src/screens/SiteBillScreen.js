import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  getSiteList,
  getStaffList,
  getAttendanceByMonth,
  getSiteExpenses,
  saveSiteExpenses,
} from '../storage/asyncStorage';
import {
  calculateStaffMonthlySalary,
  calculateSiteBill,
  formatCurrency,
  generateId,
  getTodayString,
  countWorkingDays,
  buildDailyStaffCounts,
} from '../utils/calculations';
import { exportSiteBillPDF } from '../services/pdfService';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function SiteBillScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [bills, setBills] = useState([]);
  const [expandedSite, setExpandedSite] = useState(null);

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState(''); // 'food' | 'material' | 'extra'
  const [modalSiteId, setModalSiteId] = useState(null);
  const [modalAmount, setModalAmount] = useState('');
  const [modalLabel, setModalLabel] = useState(''); // name/reason
  const [modalDate, setModalDate] = useState('');

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;

  const loadData = async () => {
    const sites = await getSiteList();
    const staffList = await getStaffList();
    const records = await getAttendanceByMonth(year, month);

    const result = [];
    for (const site of sites) {
      let staffSalary = 0;
      let otPay = 0;
      let travelAllowance = 0;

      (site.assignedStaff || []).forEach((staffId) => {
        const staffMember = staffList.find((s) => s.id === staffId);
        if (!staffMember) return;
        const staffRecords = records.filter((r) => r.staffId === staffId);
        const summary = calculateStaffMonthlySalary(staffMember.dailySalary, staffRecords);
        staffSalary += summary.totalBase;
        otPay += summary.totalOT;
        travelAllowance += summary.totalTA;
      });

      const expenses = await getSiteExpenses(site.siteId, monthKey);

      const totalFood = (expenses.foodEntries || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalMaterial = (expenses.materialEntries || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalExtra = (expenses.extraCosts || []).reduce((s, e) => s + (e.amount || 0), 0);

      const billData = {
        staffSalary,
        otPay,
        travelAllowance,
        foodAllowance: totalFood,
        transportAllowance: site.transportAllowance || 0,
        materialCost: totalMaterial,
        extraCosts: totalExtra,
      };

      const totalBill = calculateSiteBill(billData);

      const workingDays = countWorkingDays(site.startDate, site.endDate);
      const dailyStaff = buildDailyStaffCounts(records, site.assignedStaff || []);

      result.push({ site, billData, totalBill, expenses, workingDays, dailyStaff });
    }

    setBills(result);
  };

  useFocusEffect(useCallback(() => { loadData(); }, [year, month]));

  const changeMonth = (offset) => {
    let m = month + offset;
    let y = year;
    if (m > 12) { m = 1; y++; }
    if (m < 1) { m = 12; y--; }
    setMonth(m);
    setYear(y);
  };

  const openModal = (type, siteId) => {
    setModalType(type);
    setModalSiteId(siteId);
    setModalAmount('');
    setModalLabel('');
    setModalDate(getTodayString());
    setModalVisible(true);
  };

  const handleAddEntry = async () => {
    const amount = parseFloat(modalAmount);
    if (!amount || amount <= 0) return Alert.alert('Error', 'Enter a valid amount.');

    const expenses = await getSiteExpenses(modalSiteId, monthKey);

    if (modalType === 'food') {
      if (!modalDate) return Alert.alert('Error', 'Enter a date.');
      expenses.foodEntries = expenses.foodEntries || [];
      expenses.foodEntries.push({ id: generateId(), date: modalDate, amount });
    } else if (modalType === 'material') {
      if (!modalLabel.trim()) return Alert.alert('Error', 'Enter material name.');
      expenses.materialEntries = expenses.materialEntries || [];
      expenses.materialEntries.push({ id: generateId(), name: modalLabel.trim(), amount });
    } else if (modalType === 'extra') {
      if (!modalLabel.trim()) return Alert.alert('Error', 'Enter reason.');
      expenses.extraCosts = expenses.extraCosts || [];
      expenses.extraCosts.push({ id: generateId(), reason: modalLabel.trim(), amount });
    }

    await saveSiteExpenses(expenses);
    setModalVisible(false);
    loadData();
  };

  const handleDeleteEntry = async (siteId, type, entryId) => {
    const expenses = await getSiteExpenses(siteId, monthKey);
    if (type === 'food') {
      expenses.foodEntries = (expenses.foodEntries || []).filter((e) => e.id !== entryId);
    } else if (type === 'material') {
      expenses.materialEntries = (expenses.materialEntries || []).filter((e) => e.id !== entryId);
    } else if (type === 'extra') {
      expenses.extraCosts = (expenses.extraCosts || []).filter((e) => e.id !== entryId);
    }
    await saveSiteExpenses(expenses);
    loadData();
  };

  const confirmDelete = (siteId, type, entryId, label) => {
    Alert.alert('Delete', `Remove "${label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => handleDeleteEntry(siteId, type, entryId) },
    ]);
  };

  const handleExport = async (bill) => {
    await exportSiteBillPDF({
      siteName: bill.site.siteName,
      startDate: bill.site.startDate,
      endDate: bill.site.endDate,
      billData: bill.billData,
      totalBill: bill.totalBill,
      expenses: bill.expenses,
      workingDays: bill.workingDays,
      dailyStaff: bill.dailyStaff,
      monthLabel: `${MONTHS[month - 1]} ${year}`,
    });
  };

  const isExpanded = (siteId) => expandedSite === siteId;

  return (
    <View style={styles.container}>
      {/* Month Navigation */}
      <View style={styles.monthNav}>
        <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.monthText}>{MONTHS[month - 1]} {year}</Text>
        <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>▶</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={bills}
        keyExtractor={(item) => item.site.siteId}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No sites found. Create a site first.</Text>
        }
        renderItem={({ item }) => {
          const expanded = isExpanded(item.site.siteId);
          const exp = item.expenses;
          return (
            <View style={styles.card}>
              <TouchableOpacity
                style={styles.cardHeader}
                onPress={() => setExpandedSite(expanded ? null : item.site.siteId)}
              >
                <Text style={styles.name}>{item.site.siteName}</Text>
                <Text style={styles.expandIcon}>{expanded ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {/* Site info */}
              {item.site.startDate && (
                <View style={styles.dateRow}>
                  <Text style={styles.dateText}>
                    📅 {item.site.startDate} → {item.site.endDate || 'Ongoing'}
                  </Text>
                  <Text style={styles.daysText}>{item.workingDays} working days</Text>
                </View>
              )}

              {/* Daily staff counts (expanded) */}
              {expanded && item.dailyStaff.length > 0 && (
                <View style={styles.staffCountSection}>
                  <Text style={styles.staffCountTitle}>Daily Staff Count</Text>
                  {item.dailyStaff.map((d) => (
                    <View key={d.date} style={styles.entryRow}>
                      <Text style={styles.entryDate}>{d.date}</Text>
                      <Text style={styles.entryAmount}>{d.staffCount} staff</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Summary rows */}
              <InfoRow label="Staff Salary" value={formatCurrency(item.billData.staffSalary)} />
              <InfoRow label="Overtime Pay" value={formatCurrency(item.billData.otPay)} />
              <InfoRow label="Travel Allowance" value={formatCurrency(item.billData.travelAllowance)} />
              <InfoRow label="Transport Allowance" value={formatCurrency(item.billData.transportAllowance)} />

              {/* Food Allowance */}
              <View style={styles.sectionRow}>
                <InfoRow label="Food Allowance" value={formatCurrency(item.billData.foodAllowance)} />
                <TouchableOpacity style={styles.addSmBtn} onPress={() => openModal('food', item.site.siteId)}>
                  <Text style={styles.addSmBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>
              {expanded && (exp.foodEntries || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={() => confirmDelete(item.site.siteId, 'food', e.id, e.date)}>
                  <Text style={styles.entryDate}>{e.date}</Text>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Material Cost */}
              <View style={styles.sectionRow}>
                <InfoRow label="Material Cost" value={formatCurrency(item.billData.materialCost)} />
                <TouchableOpacity style={styles.addSmBtn} onPress={() => openModal('material', item.site.siteId)}>
                  <Text style={styles.addSmBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>
              {expanded && (exp.materialEntries || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={() => confirmDelete(item.site.siteId, 'material', e.id, e.name)}>
                  <Text style={styles.entryLabel}>{e.name}</Text>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Extra Costs */}
              <View style={styles.sectionRow}>
                <InfoRow label="Extra Costs" value={formatCurrency(item.billData.extraCosts)} />
                <TouchableOpacity style={styles.addSmBtn} onPress={() => openModal('extra', item.site.siteId)}>
                  <Text style={styles.addSmBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>
              {expanded && (exp.extraCosts || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={() => confirmDelete(item.site.siteId, 'extra', e.id, e.reason)}>
                  <Text style={styles.entryLabel}>{e.reason}</Text>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              <View style={styles.divider} />
              <InfoRow label="Total Site Bill" value={formatCurrency(item.totalBill)} bold />

              <TouchableOpacity style={styles.pdfBtn} onPress={() => handleExport(item)}>
                <Text style={styles.pdfBtnText}>📄 Export PDF</Text>
              </TouchableOpacity>
            </View>
          );
        }}
      />

      {/* Add Entry Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {modalType === 'food' ? 'Add Food Cost' : modalType === 'material' ? 'Add Material' : 'Add Extra Cost'}
            </Text>

            {modalType === 'food' && (
              <>
                <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
                <TextInput style={styles.modalInput} value={modalDate} onChangeText={setModalDate}
                  placeholder="2026-03-10" />
              </>
            )}

            {modalType === 'material' && (
              <>
                <Text style={styles.modalLabel}>Material Name</Text>
                <TextInput style={styles.modalInput} value={modalLabel} onChangeText={setModalLabel}
                  placeholder="e.g. Cement, Bricks" />
              </>
            )}

            {modalType === 'extra' && (
              <>
                <Text style={styles.modalLabel}>Reason</Text>
                <TextInput style={styles.modalInput} value={modalLabel} onChangeText={setModalLabel}
                  placeholder="e.g. Equipment repair" />
              </>
            )}

            <Text style={styles.modalLabel}>Amount (₹)</Text>
            <TextInput style={styles.modalInput} value={modalAmount} onChangeText={setModalAmount}
              keyboardType="numeric" placeholder="0" />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleAddEntry}>
                <Text style={styles.saveBtnText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function InfoRow({ label, value, bold }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, bold && { fontWeight: '700' }]}>{label}</Text>
      <Text style={[styles.infoValue, bold && { fontWeight: '700', color: '#00897b' }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa' },
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    elevation: 2,
  },
  navBtn: { padding: 8 },
  navBtnText: { fontSize: 18, color: '#1a73e8', fontWeight: '700' },
  monthText: { fontSize: 16, fontWeight: '600', color: '#333' },
  list: { padding: 16, paddingBottom: 20 },
  empty: { textAlign: 'center', color: '#999', marginTop: 60, fontSize: 15 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  name: { fontSize: 18, fontWeight: '700', color: '#222' },
  expandIcon: { fontSize: 14, color: '#888' },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#fdf6ec',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  dateText: { fontSize: 12, color: '#8d6e00' },
  daysText: { fontSize: 12, fontWeight: '700', color: '#8d6e00' },
  staffCountSection: { marginBottom: 8 },
  staffCountTitle: { fontSize: 13, fontWeight: '700', color: '#555', marginBottom: 4 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addSmBtn: {
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  addSmBtnText: { color: '#2e7d32', fontSize: 12, fontWeight: '600' },
  entryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
    paddingHorizontal: 12,
    backgroundColor: '#fafafa',
    borderRadius: 4,
    marginVertical: 1,
  },
  entryDate: { fontSize: 12, color: '#777' },
  entryLabel: { fontSize: 12, color: '#555', flex: 1 },
  entryAmount: { fontSize: 12, color: '#333', fontWeight: '600' },
  pdfBtn: {
    backgroundColor: '#e0f2f1',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  pdfBtnText: { color: '#00897b', fontWeight: '600', fontSize: 14 },
  divider: { height: 1, backgroundColor: '#eee', marginVertical: 10 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    flex: 1,
  },
  infoLabel: { fontSize: 14, color: '#555' },
  infoValue: { fontSize: 14, color: '#222' },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#222', marginBottom: 16 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 4, marginTop: 10 },
  modalInput: {
    backgroundColor: '#f5f7fa',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 20, gap: 12 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 20 },
  cancelBtnText: { color: '#888', fontSize: 15, fontWeight: '600' },
  saveBtn: {
    backgroundColor: '#1a73e8',
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
