import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { showAlert, showError } from '../utils/alert';
import { useFocusEffect } from '@react-navigation/native';
import {
  getSiteList,
  getStaffList,
  getAttendanceRecords,
  getSiteExpenses,
  saveSiteExpenses,
  updateSite,
} from '../storage/realmStorage';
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

const PRESET_MATERIALS = [
  'BOARD', 'SECTION', 'INTER', 'PERIMETER', 'L ANGLE',
  'SCREW 1inch', 'SCREW 1.5inch', 'PLUG', 'BOLT', 'PUTTY',
  'TAP', 'STUD', 'FLOOR',
];

function toMonthKey(dateValue) {
  const text = String(dateValue || '').trim();
  const m = text.match(/^(\d{4})-(\d{1,2})/);
  if (!m) return '';
  return `${m[1]}-${String(Number(m[2])).padStart(2, '0')}`;
}

function toDateStamp(dateValue) {
  const text = String(dateValue || '').trim();
  const m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
}

function hasSiteStarted(site) {
  const startStamp = toDateStamp(site?.startDate);
  const todayStamp = toDateStamp(getTodayString());
  if (startStamp == null || todayStamp == null) return false;
  return startStamp <= todayStamp;
}

function isDateInMonth(dateValue, monthKey) {
  if (!monthKey) return false;
  return toMonthKey(dateValue) === monthKey;
}

function getSiteExpenseMonthKey(site) {
  return toMonthKey(site?.startDate) || toMonthKey(getTodayString()) || 'all';
}

function emptyExpenses(siteId, month) {
  return {
    siteId,
    month,
    foodEntries: [],
    transportEntries: [],
    materialEntries: [],
    extraCosts: [],
    materialReturns: [],
    siteAdvances: [],
    shopPayments: [],
  };
}

export default function SiteBillScreen() {
  const [bills, setBills] = useState([]);
  const [expandedSite, setExpandedSite] = useState(null);

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState('');
  const [modalSiteId, setModalSiteId] = useState(null);
  const [modalAmount, setModalAmount] = useState('');
  const [modalLabel, setModalLabel] = useState('');
  const [modalDate, setModalDate] = useState('');
  const [modalQty, setModalQty] = useState('');
  const [modalRate, setModalRate] = useState('');
  const [modalIsCredit, setModalIsCredit] = useState(false);

  // Batch material modal state
  const [batchModalVisible, setBatchModalVisible] = useState(false);
  const [batchSiteId, setBatchSiteId] = useState(null);
  const [batchDate, setBatchDate] = useState(getTodayString());
  const [batchIsCredit, setBatchIsCredit] = useState(false);
  const [batchRows, setBatchRows] = useState([]);
  const [batchOtherName, setBatchOtherName] = useState('');
  const [batchOtherQty, setBatchOtherQty] = useState('');
  const [batchOtherRate, setBatchOtherRate] = useState('');

  // Edit mode state for site advance
  const [editingEntryId, setEditingEntryId] = useState(null);

  const resolveExpenseMonthKey = async (siteId) => {
    const localSite = bills.find((b) => b.site.siteId === siteId)?.site;
    if (localSite) return getSiteExpenseMonthKey(localSite);

    const sites = await getSiteList();
    const matched = sites.find((s) => s.siteId === siteId);
    return getSiteExpenseMonthKey(matched);
  };

  const loadData = async () => {
    const sites = await getSiteList();
    const staffList = await getStaffList();
    const records = await getAttendanceRecords();

    const result = [];
    for (const site of sites) {
      const monthKey = getSiteExpenseMonthKey(site);
      let staffSalary = 0;
      let otPay = 0;
      let travelAllowance = 0;

      const siteMonthRecords = records.filter(
        (r) =>
          r.siteName === site.siteName &&
          isDateInMonth(r.date, monthKey) &&
          (!site.startDate || r.date >= site.startDate)
      );

      (site.assignedStaff || []).forEach((staffId) => {
        const staffMember = staffList.find((s) => s.id === staffId);
        if (!staffMember) return;
        const staffRecords = siteMonthRecords.filter((r) => r.staffId === staffId);
        const summary = calculateStaffMonthlySalary(staffMember.dailySalary, staffRecords);
        staffSalary += summary.totalBase;
        otPay += summary.totalOT;
        travelAllowance += summary.totalTA;
      });

      const expenses = await getSiteExpenses(site.siteId, monthKey);

      const totalFood = (expenses.foodEntries || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalMaterial = (expenses.materialEntries || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalExtra = (expenses.extraCosts || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalMaterialReturn = (expenses.materialReturns || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalSiteAdvance = (expenses.siteAdvances || []).reduce((s, e) => s + (e.amount || 0), 0);
      const totalTransport = (expenses.transportEntries || []).reduce((s, e) => s + (e.amount || 0), 0);

      const totalShopCredit = (expenses.materialEntries || []).filter((e) => e.isCredit).reduce((s, e) => s + (e.amount || 0), 0);
      const totalShopPaid = (expenses.shopPayments || []).reduce((s, e) => s + (e.amount || 0), 0);
      const shopBalance = totalShopCredit - totalShopPaid;

      const billData = {
        staffSalary,
        otPay,
        travelAllowance,
        foodAllowance: totalFood,
        transportAllowance: totalTransport,
        materialCost: totalMaterial,
        extraCosts: totalExtra,
        materialReturn: totalMaterialReturn,
      };

      const totalBill = calculateSiteBill(billData);

      const quotationAmount = site.quotationAmount || 0;
      const profitLoss = quotationAmount > 0 ? quotationAmount - totalBill : 0;
      const balanceToCollect = quotationAmount - totalSiteAdvance;

      const workingDays = countWorkingDays(site.startDate, site.endDate);
      const dailyStaff = buildDailyStaffCounts(siteMonthRecords, site.assignedStaff || [], site.siteName, site.startDate);

      result.push({
        site, billData, totalBill, expenses, workingDays, dailyStaff,
        quotationAmount, siteAdvance: totalSiteAdvance, profitLoss, balanceToCollect,
        shopCredit: totalShopCredit, shopPaid: totalShopPaid, shopBalance, monthKey,
      });
    }

    setBills(result);
    // Sync detail view if open
    setDetailBill((prev) => {
      if (!prev) return null;
      return result.find((b) => b.site.siteId === prev.site.siteId) || null;
    });
  };

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const openModal = (type, siteId, prefill) => {
    setModalType(type);
    setModalSiteId(siteId);
    setModalAmount(prefill ? String(prefill) : '');
    setModalLabel('');
    setModalDate(getTodayString());
    setModalQty('');
    setModalRate('');
    setModalIsCredit(false);
    setModalVisible(true);
  };

  const openPresetMaterial = (siteId, name) => {
    setModalType('material');
    setModalSiteId(siteId);
    setModalLabel(name);
    setModalAmount('');
    setModalDate(getTodayString());
    setModalQty('');
    setModalRate('');
    setModalIsCredit(false);
    setModalVisible(true);
  };

  const openBatchMaterialModal = (siteId) => {
    setBatchSiteId(siteId);
    setBatchDate(getTodayString());
    setBatchIsCredit(false);
    setBatchRows(PRESET_MATERIALS.map((name) => ({ name, qty: '', rate: '' })));
    setBatchOtherName('');
    setBatchOtherQty('');
    setBatchOtherRate('');
    setBatchModalVisible(true);
  };

  const updateBatchRow = (index, field, value) => {
    setBatchRows((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleBatchSave = async () => {
    const monthKey = await resolveExpenseMonthKey(batchSiteId);
    const expenses = await getSiteExpenses(batchSiteId, monthKey);
    expenses.materialEntries = expenses.materialEntries || [];

    let addedCount = 0;

    // Add preset rows with valid qty and rate
    batchRows.forEach((row) => {
      const qty = parseFloat(row.qty) || 0;
      const rate = parseFloat(row.rate) || 0;
      if (qty > 0 && rate > 0) {
        expenses.materialEntries.push({
          id: generateId(),
          name: row.name,
          amount: qty * rate,
          qty,
          rate,
          date: batchDate,
          isCredit: batchIsCredit,
        });
        addedCount++;
      }
    });

    // Add "Other" row if filled
    const otherQty = parseFloat(batchOtherQty) || 0;
    const otherRate = parseFloat(batchOtherRate) || 0;
    if (batchOtherName.trim() && otherQty > 0 && otherRate > 0) {
      expenses.materialEntries.push({
        id: generateId(),
        name: batchOtherName.trim(),
        amount: otherQty * otherRate,
        qty: otherQty,
        rate: otherRate,
        date: batchDate,
        isCredit: batchIsCredit,
      });
      addedCount++;
    }

    if (addedCount === 0) {
      return showError('No entries', 'Enter qty and rate for at least one material.');
    }

    await saveSiteExpenses(expenses);
    setBatchModalVisible(false);
    loadData();
  };

  // Auto-calculate amount from qty × rate
  const onQtyChange = (val) => {
    setModalQty(val);
    const q = parseFloat(val) || 0;
    const r = parseFloat(modalRate) || 0;
    if (q > 0 && r > 0) setModalAmount(String(q * r));
  };
  const onRateChange = (val) => {
    setModalRate(val);
    const q = parseFloat(modalQty) || 0;
    const r = parseFloat(val) || 0;
    if (q > 0 && r > 0) setModalAmount(String(q * r));
  };

  const handleAddEntry = async () => {
    const amount = parseFloat(modalAmount);

    // Quotation updates site directly
    if (modalType === 'quotation') {
      if (isNaN(amount) || amount < 0) return showError('Error', 'Enter a valid amount.');
      const sites = await getSiteList();
      const site = sites.find((s) => s.siteId === modalSiteId);
      if (!site) return;
      site.quotationAmount = amount;
      await updateSite(site);
      setModalVisible(false);
      loadData();
      return;
    }

    if (!amount || amount <= 0) return showError('Error', 'Enter a valid amount.');

    const monthKey = await resolveExpenseMonthKey(modalSiteId);
    const expenses = await getSiteExpenses(modalSiteId, monthKey);
    const qty = parseFloat(modalQty) || 0;
    const rate = parseFloat(modalRate) || 0;

    if (modalType === 'food') {
      if (!modalDate) return showError('Error', 'Enter a date.');
      expenses.foodEntries = expenses.foodEntries || [];
      expenses.foodEntries.push({ id: generateId(), date: modalDate, amount });
    } else if (modalType === 'transport') {
      if (!modalDate) return showError('Error', 'Enter a date.');
      expenses.transportEntries = expenses.transportEntries || [];
      expenses.transportEntries.push({ id: generateId(), date: modalDate, amount });
    } else if (modalType === 'material') {
      if (!modalLabel.trim()) return showError('Error', 'Enter material name.');
      expenses.materialEntries = expenses.materialEntries || [];
      expenses.materialEntries.push({
        id: generateId(), name: modalLabel.trim(), amount,
        qty: qty || null, rate: rate || null, date: modalDate,
        isCredit: modalIsCredit,
      });
    } else if (modalType === 'extra') {
      if (!modalLabel.trim()) return showError('Error', 'Enter reason.');
      expenses.extraCosts = expenses.extraCosts || [];
      expenses.extraCosts.push({ id: generateId(), reason: modalLabel.trim(), amount });
    } else if (modalType === 'materialReturn') {
      if (!modalLabel.trim()) return showError('Error', 'Enter item name.');
      expenses.materialReturns = expenses.materialReturns || [];
      expenses.materialReturns.push({
        id: generateId(), name: modalLabel.trim(), amount,
        qty: qty || null, rate: rate || null, date: modalDate,
      });
    } else if (modalType === 'siteAdvance') {
      if (!modalDate) return showError('Error', 'Enter a date.');
      expenses.siteAdvances = expenses.siteAdvances || [];
      if (editingEntryId) {
        // Edit existing entry
        const idx = expenses.siteAdvances.findIndex((e) => e.id === editingEntryId);
        if (idx >= 0) {
          expenses.siteAdvances[idx] = { ...expenses.siteAdvances[idx], date: modalDate, amount };
        }
        setEditingEntryId(null);
      } else {
        expenses.siteAdvances.push({
          id: generateId(), date: modalDate, amount,
        });
      }
    } else if (modalType === 'shopPayment') {
      if (!modalDate) return showError('Error', 'Enter a date.');
      expenses.shopPayments = expenses.shopPayments || [];
      expenses.shopPayments.push({
        id: generateId(), date: modalDate, amount,
      });
    }

    await saveSiteExpenses(expenses);
    setModalVisible(false);
    loadData();
  };

  const handleDeleteEntry = async (siteId, type, entryId) => {
    const monthKey = await resolveExpenseMonthKey(siteId);
    const expenses = await getSiteExpenses(siteId, monthKey);
    if (type === 'food') {
      expenses.foodEntries = (expenses.foodEntries || []).filter((e) => e.id !== entryId);
    } else if (type === 'transport') {
      expenses.transportEntries = (expenses.transportEntries || []).filter((e) => e.id !== entryId);
    } else if (type === 'material') {
      expenses.materialEntries = (expenses.materialEntries || []).filter((e) => e.id !== entryId);
    } else if (type === 'extra') {
      expenses.extraCosts = (expenses.extraCosts || []).filter((e) => e.id !== entryId);
    } else if (type === 'materialReturn') {
      expenses.materialReturns = (expenses.materialReturns || []).filter((e) => e.id !== entryId);
    } else if (type === 'siteAdvance') {
      expenses.siteAdvances = (expenses.siteAdvances || []).filter((e) => e.id !== entryId);
    } else if (type === 'shopPayment') {
      expenses.shopPayments = (expenses.shopPayments || []).filter((e) => e.id !== entryId);
    }
    await saveSiteExpenses(expenses);
    loadData();
  };

  const handleResetMonthBill = (site) => {
    if (site.isClosed) {
      showError('Locked Site', 'This site is permanently closed and cannot be reset.');
      return;
    }

    if (hasSiteStarted(site)) {
      showError('Not Allowed', 'This site has already started and cannot be reset.');
      return;
    }

    const monthKey = getSiteExpenseMonthKey(site);
    showAlert(
      'Reset Monthly Bill',
      `Reset all bill entries for ${site.siteName} in ${monthKey}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await saveSiteExpenses(emptyExpenses(site.siteId, monthKey));
            if (site.isFinished) {
              await updateSite({ ...site, isFinished: false, finishedDate: '' });
            }
            loadData();
          },
        },
      ]
    );
  };

  const confirmDelete = (siteId, type, entryId, label) => {
    showAlert('Delete', `Remove "${label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => handleDeleteEntry(siteId, type, entryId) },
    ]);
  };

  const confirmAdvanceAction = (siteId, entry) => {
    showAlert('Site Advance', `${entry.date} — ₹${entry.amount}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: '✏️ Edit',
        onPress: () => {
          setEditingEntryId(entry.id);
          setModalType('siteAdvance');
          setModalSiteId(siteId);
          setModalDate(entry.date);
          setModalAmount(String(entry.amount));
          setModalVisible(true);
        },
      },
      {
        text: '🗑️ Delete',
        style: 'destructive',
        onPress: () => handleDeleteEntry(siteId, 'siteAdvance', entry.id),
      },
    ]);
  };

  const handleFinishSite = (site) => {
    if (site.isClosed) return; // permanently closed — cannot reopen
    if (site.isFinished) {
      showAlert('Reopen Site', `Reopen "${site.siteName}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reopen', onPress: async () => {
            await updateSite({ ...site, isFinished: false, finishedDate: '' });
            loadData();
          }
        },
      ]);
    } else {
      showAlert('Finish Site', `Mark "${site.siteName}" as finished?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Finish', style: 'destructive', onPress: async () => {
            await updateSite({ ...site, isFinished: true, finishedDate: getTodayString() });
            loadData();
          }
        },
      ]);
    }
  };

  const handleCloseSite = (site) => {
    showAlert(
      'Close Site Permanently',
      `Permanently close "${site.siteName}"? This cannot be undone — the site will be locked forever and cannot be reopened.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Permanently',
          style: 'destructive',
          onPress: async () => {
            await updateSite({ ...site, isFinished: true, isClosed: true, finishedDate: site.finishedDate || getTodayString() });
            loadData();
          },
        },
      ]
    );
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
      monthLabel: bill.monthKey,

      quotationAmount: bill.quotationAmount,
      siteAdvance: bill.siteAdvance,
      profitLoss: bill.profitLoss,
      balanceToCollect: bill.balanceToCollect,
      isFinished: bill.site.isFinished,
      finishedDate: bill.site.finishedDate,
    });
  };

  // ── Detail view state ──────────────────────────────────────
  const [detailBill, setDetailBill] = useState(null);

  const openDetail = (bill) => {
    setExpandedSite(null);
    setDetailBill(bill);
  };

  const closeDetail = () => setDetailBill(null);

  // Keep detail in sync after saves
  const loadDataAndRefreshDetail = async () => {
    await loadData();
    if (detailBill) {
      // will be refreshed via bills state update below
    }
  };

  const isExpanded = (siteId) => expandedSite === siteId;

  const modalTitleText = () => {
    switch (modalType) {
      case 'food': return 'Add Food Cost';
      case 'transport': return 'Add Transport Cost';
      case 'material': return 'Add Material';
      case 'extra': return 'Add Extra Cost';
      case 'materialReturn': return 'Add Material Return';
      case 'quotation': return 'Set Quotation Amount';
      case 'siteAdvance': return 'Add Site Advance';
      case 'shopPayment': return 'Add Shop Payment';
      default: return 'Add Entry';
    }
  };

  const isMaterialModal = modalType === 'material' || modalType === 'materialReturn';

  // ── Split bills into sections ────────────────────────────
  const inProgressBills = bills.filter((b) => !b.site.isFinished);
  const finishedBills = bills.filter((b) => b.site.isFinished);

  // ── Compact list card ────────────────────────────────────
  const renderListCard = (item) => {
    const finished = item.site.isFinished;
    const closed = item.site.isClosed;
    return (
      <TouchableOpacity
        key={item.site.siteId}
        style={[styles.listCard, finished && styles.listCardFinished, closed && styles.listCardClosed]}
        onPress={() => openDetail(item)}
        activeOpacity={0.8}
      >
        <View style={styles.listCardLeft}>
          <Text style={styles.listCardName}>{item.site.siteName}</Text>
          {item.site.startDate ? (
            <Text style={styles.listCardDates}>
              {item.site.startDate} → {item.site.endDate || 'Ongoing'}
            </Text>
          ) : null}
          {closed ? (
            <Text style={styles.listCardClosedBadge}>🔒 Permanently Closed</Text>
          ) : finished ? (
            <Text style={styles.listCardFinishedBadge}>✅ Finished {item.site.finishedDate || ''}</Text>
          ) : null}
        </View>
        <View style={styles.listCardRight}>
          <Text style={styles.listCardBillLabel}>Total Bill</Text>
          <Text style={styles.listCardBillValue}>{formatCurrency(item.totalBill)}</Text>
          {item.quotationAmount > 0 && (
            <Text style={[styles.listCardPL, { color: item.profitLoss >= 0 ? '#2e7d32' : '#c62828' }]}>
              {item.profitLoss >= 0 ? '+' : ''}{formatCurrency(item.profitLoss)}
            </Text>
          )}
        </View>
        <Text style={styles.listCardChevron}>›</Text>
      </TouchableOpacity>
    );
  };

  // ── Detail view (full page) ──────────────────────────────
  if (detailBill) {
    const item = detailBill;
    const exp = item.expenses;
    const finished = item.site.isFinished;
    const closed = item.site.isClosed;
    const started = hasSiteStarted(item.site);
    const locked = finished; // finished OR closed → read-only
    const expanded = true; // always show all entries in detail

    return (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'android' ? 80 : 0}
      >
        <View style={styles.container}>
          {/* Back header */}
          <View style={styles.detailHeader}>
            <TouchableOpacity onPress={closeDetail} style={styles.backBtn}>
              <Text style={styles.backBtnText}>‹ Back</Text>
            </TouchableOpacity>
            <Text style={styles.detailHeaderTitle} numberOfLines={1}>{item.site.siteName}</Text>
            <View style={{ width: 60 }} />
          </View>

          <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 60 }]}>
            <View style={[styles.card, finished && styles.cardFinished]}>
              {/* Finished / Closed badge */}
              {closed ? (
                <View style={styles.closedBanner}>
                  <Text style={styles.closedBannerText}>🔒 Permanently Closed</Text>
                </View>
              ) : finished ? (
                <View style={styles.finishedBanner}>
                  <Text style={styles.finishedBannerText}>✅ Finished {item.site.finishedDate || ''}</Text>
                </View>
              ) : null}

              {/* Site info */}
              {item.site.startDate && (
                <View style={styles.dateRow}>
                  <Text style={styles.dateText}>
                    📅 {item.site.startDate} → {item.site.endDate || 'Ongoing'}
                  </Text>
                  <Text style={styles.daysText}>{item.workingDays} working days</Text>
                </View>
              )}

              {/* Daily staff counts */}
              {item.dailyStaff.length > 0 && (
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

              {/* Transport Allowance */}
              <View style={styles.sectionRow}>
                <InfoRow label="Transport Allowance" value={formatCurrency(item.billData.transportAllowance)} />
                {!locked && (
                  <TouchableOpacity style={styles.addSmBtn} onPress={() => openModal('transport', item.site.siteId)}>
                    <Text style={styles.addSmBtnText}>+ Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              {(exp.transportEntries || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={locked ? undefined : () => confirmDelete(item.site.siteId, 'transport', e.id, e.date)}>
                  <Text style={styles.entryDate}>{e.date}</Text>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Food Allowance */}
              <View style={styles.sectionRow}>
                <InfoRow label="Food Allowance" value={formatCurrency(item.billData.foodAllowance)} />
                {!locked && (
                  <TouchableOpacity style={styles.addSmBtn} onPress={() => openModal('food', item.site.siteId)}>
                    <Text style={styles.addSmBtnText}>+ Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              {(exp.foodEntries || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={locked ? undefined : () => confirmDelete(item.site.siteId, 'food', e.id, e.date)}>
                  <Text style={styles.entryDate}>{e.date}</Text>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Material Cost */}
              <View style={styles.sectionRow}>
                <InfoRow label="Material Cost" value={formatCurrency(item.billData.materialCost)} />
                {!locked && (
                  <TouchableOpacity style={styles.addSmBtn} onPress={() => openBatchMaterialModal(item.site.siteId)}>
                    <Text style={styles.addSmBtnText}>+ Add Materials</Text>
                  </TouchableOpacity>
                )}
              </View>
              {(exp.materialEntries || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={locked ? undefined : () => confirmDelete(item.site.siteId, 'material', e.id, e.name)}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.entryLabel}>{e.name}</Text>
                      {e.isCredit && <Text style={styles.creditBadge}>CREDIT</Text>}
                    </View>
                    {(e.qty || e.rate) ? (
                      <Text style={styles.entryMeta}>
                        {e.qty || 0} × {formatCurrency(e.rate || 0)}{e.date ? `  •  ${e.date}` : ''}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Extra Costs */}
              <View style={styles.sectionRow}>
                <InfoRow label="Extra Costs" value={formatCurrency(item.billData.extraCosts)} />
                {!locked && (
                  <TouchableOpacity style={styles.addSmBtn} onPress={() => openModal('extra', item.site.siteId)}>
                    <Text style={styles.addSmBtnText}>+ Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              {(exp.extraCosts || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={locked ? undefined : () => confirmDelete(item.site.siteId, 'extra', e.id, e.reason)}>
                  <Text style={styles.entryLabel}>{e.reason}</Text>
                  <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Material Return */}
              <View style={styles.sectionRow}>
                <InfoRow label="Material Return (−)" value={formatCurrency(item.billData.materialReturn)} color="#2e7d32" />
                {!locked && (
                  <TouchableOpacity style={[styles.addSmBtn, { backgroundColor: '#fff3e0' }]}
                    onPress={() => openModal('materialReturn', item.site.siteId)}>
                    <Text style={[styles.addSmBtnText, { color: '#e65100' }]}>+ Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              {(exp.materialReturns || []).map((e) => (
                <TouchableOpacity key={e.id} style={styles.entryRow}
                  onLongPress={locked ? undefined : () => confirmDelete(item.site.siteId, 'materialReturn', e.id, e.name)}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.entryLabel}>{e.name}</Text>
                    {(e.qty || e.rate) ? (
                      <Text style={styles.entryMeta}>
                        {e.qty || 0} × {formatCurrency(e.rate || 0)}{e.date ? `  •  ${e.date}` : ''}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.entryAmount, { color: '#2e7d32' }]}>{formatCurrency(e.amount)}</Text>
                </TouchableOpacity>
              ))}

              {/* Shop Credit Balance */}
              {item.shopCredit > 0 && (
                <View style={styles.shopSection}>
                  <View style={styles.sectionRow}>
                    <InfoRow label="Shop Credit" value={formatCurrency(item.shopCredit)} color="#c62828" />
                  </View>
                  <View style={styles.sectionRow}>
                    <InfoRow label="Shop Paid" value={formatCurrency(item.shopPaid)} color="#2e7d32" />
                    {!locked && (
                      <TouchableOpacity style={[styles.addSmBtn, { backgroundColor: '#fce4ec' }]}
                        onPress={() => openModal('shopPayment', item.site.siteId)}>
                        <Text style={[styles.addSmBtnText, { color: '#c62828' }]}>+ Pay</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {(exp.shopPayments || []).map((e) => (
                    <TouchableOpacity key={e.id} style={styles.entryRow}
                      onLongPress={locked ? undefined : () => confirmDelete(item.site.siteId, 'shopPayment', e.id, e.date)}>
                      <Text style={styles.entryDate}>{e.date}</Text>
                      <Text style={[styles.entryAmount, { color: '#2e7d32' }]}>{formatCurrency(e.amount)}</Text>
                    </TouchableOpacity>
                  ))}
                  <InfoRow
                    label="Shop Balance"
                    value={formatCurrency(item.shopBalance)}
                    color={item.shopBalance > 0 ? '#c62828' : '#2e7d32'}
                    bold
                  />
                </View>
              )}

              <View style={styles.divider} />
              <InfoRow label="Total Site Bill" value={formatCurrency(item.totalBill)} bold />

              {/* Quotation & Profit Section */}
              <View style={styles.divider} />
              <View style={styles.profitSection}>
                <View style={styles.sectionRow}>
                  <InfoRow label="Quotation Amount" value={formatCurrency(item.quotationAmount)} />
                  {!locked && (
                    <TouchableOpacity style={[styles.addSmBtn, { backgroundColor: '#e3f2fd' }]}
                      onPress={() => openModal('quotation', item.site.siteId, item.quotationAmount)}>
                      <Text style={[styles.addSmBtnText, { color: '#1565c0' }]}>✎ Set</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.sectionRow}>
                  <InfoRow label="Site Advance" value={formatCurrency(item.siteAdvance)} />
                  {!locked && (
                    <TouchableOpacity style={[styles.addSmBtn, { backgroundColor: '#e3f2fd' }]}
                      onPress={() => openModal('siteAdvance', item.site.siteId)}>
                      <Text style={[styles.addSmBtnText, { color: '#1565c0' }]}>+ Add</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {(exp.siteAdvances || []).map((e) => (
                  <TouchableOpacity key={e.id} style={styles.entryRow}
                    onPress={locked ? undefined : () => confirmAdvanceAction(item.site.siteId, e)}>
                    <Text style={styles.entryDate}>{e.date}</Text>
                    <Text style={styles.entryAmount}>{formatCurrency(e.amount)}</Text>
                  </TouchableOpacity>
                ))}
                {item.quotationAmount > 0 && (
                  <>
                    <InfoRow
                      label="Profit / Loss"
                      value={`${item.profitLoss >= 0 ? '+' : ''}${formatCurrency(item.profitLoss)}`}
                      color={item.profitLoss >= 0 ? '#2e7d32' : '#c62828'}
                      bold
                    />
                    <InfoRow
                      label="Balance to Collect"
                      value={formatCurrency(item.balanceToCollect)}
                      color={item.balanceToCollect > 0 ? '#1565c0' : '#2e7d32'}
                      bold
                    />
                  </>
                )}
              </View>

              {/* Action buttons */}
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.pdfBtn} onPress={() => handleExport(item)}>
                  <Text style={styles.pdfBtnText}>📄 Export PDF</Text>
                </TouchableOpacity>
                {!closed && (
                  <TouchableOpacity
                    style={[styles.finishBtn, finished && styles.finishBtnActive]}
                    onPress={() => handleFinishSite(item.site)}
                  >
                    <Text style={[styles.finishBtnText, finished && styles.finishBtnTextActive]}>
                      {finished ? '🔓 Reopen' : '✅ Finish Site'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              {!closed && (
                <TouchableOpacity
                  style={[styles.resetBtn, started && { opacity: 0.5 }]}
                  onPress={() => handleResetMonthBill(item.site)}
                  disabled={started}
                >
                  <Text style={styles.resetBtnText}>
                    {started ? '🔒 Reset Locked (Site Started)' : `♻ Reset ${item.monthKey} Bill`}
                  </Text>
                </TouchableOpacity>
              )}
              {finished && !closed && (
                <TouchableOpacity
                  style={styles.closePermBtn}
                  onPress={() => handleCloseSite(item.site)}
                >
                  <Text style={styles.closePermBtnText}>🔒 Close Permanently</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>

          {/* Modals (same as list view) */}
          {renderModals()}
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── List view ────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'android' ? 80 : 0}
    >
      <View style={styles.container}>
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 40 }]}>
          {bills.length === 0 && (
            <Text style={styles.empty}>No sites found. Create a site first.</Text>
          )}

          {/* In Progress */}
          {inProgressBills.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionHeaderText}>🔨 In Progress</Text>
                <Text style={styles.sectionHeaderCount}>{inProgressBills.length}</Text>
              </View>
              {inProgressBills.map(renderListCard)}
            </>
          )}

          {/* Finished */}
          {finishedBills.length > 0 && (
            <>
              <View style={[styles.sectionHeader, { marginTop: inProgressBills.length > 0 ? 12 : 0 }]}>
                <Text style={[styles.sectionHeaderText, { color: '#2e7d32' }]}>✅ Finished</Text>
                <Text style={[styles.sectionHeaderCount, { backgroundColor: '#e8f5e9', color: '#2e7d32' }]}>{finishedBills.length}</Text>
              </View>
              {finishedBills.map(renderListCard)}
            </>
          )}
        </ScrollView>

        {renderModals()}
      </View>
    </KeyboardAvoidingView>
  );

  function renderModals() {
    return (
      <>
        {/* Add Entry Modal */}
        <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'android' ? 80 : 0}
          >
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
              <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>{modalTitleText()}</Text>

              {modalType === 'food' && (
                <>
                  <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.modalInput} value={modalDate} onChangeText={setModalDate}
                    placeholder="2026-03-10" />
                </>
              )}

              {modalType === 'transport' && (
                <>
                  <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.modalInput} value={modalDate} onChangeText={setModalDate}
                    placeholder="2026-03-10" />
                </>
              )}

              {modalType === 'shopPayment' && (
                <>
                  <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.modalInput} value={modalDate} onChangeText={setModalDate}
                    placeholder="2026-03-10" />
                </>
              )}

              {isMaterialModal && (
                <>
                  <Text style={styles.modalLabel}>
                    {modalType === 'materialReturn' ? 'Item Name' : 'Material Name'}
                  </Text>
                  <TextInput style={styles.modalInput} value={modalLabel} onChangeText={setModalLabel}
                    placeholder={modalType === 'materialReturn' ? 'e.g. Returned pipes' : 'e.g. Cement, Bricks'} />

                  <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.modalInput} value={modalDate} onChangeText={setModalDate}
                    placeholder="2026-03-10" />

                  {modalType === 'material' && (
                    <View style={styles.creditToggleRow}>
                      <TouchableOpacity
                        style={[styles.creditToggle, !modalIsCredit && styles.creditToggleActive]}
                        onPress={() => setModalIsCredit(false)}>
                        <Text style={[styles.creditToggleText, !modalIsCredit && styles.creditToggleTextActive]}>💰 Paid</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.creditToggle, modalIsCredit && styles.creditToggleCreditActive]}
                        onPress={() => setModalIsCredit(true)}>
                        <Text style={[styles.creditToggleText, modalIsCredit && styles.creditToggleTextActive]}>🏪 Credit</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.qtyRateRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalLabel}>Quantity</Text>
                      <TextInput style={styles.modalInput} value={modalQty} onChangeText={onQtyChange}
                        keyboardType="numeric" placeholder="0" />
                    </View>
                    <View style={{ width: 12 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalLabel}>Rate (₹)</Text>
                      <TextInput style={styles.modalInput} value={modalRate} onChangeText={onRateChange}
                        keyboardType="numeric" placeholder="0" />
                    </View>
                  </View>
                </>
              )}

              {modalType === 'extra' && (
                <>
                  <Text style={styles.modalLabel}>Reason</Text>
                  <TextInput style={styles.modalInput} value={modalLabel} onChangeText={setModalLabel}
                    placeholder="e.g. Equipment repair" />
                </>
              )}

              {modalType === 'siteAdvance' && (
                <>
                  <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.modalInput} value={modalDate} onChangeText={setModalDate}
                    placeholder="2026-03-10" />
                </>
              )}

              <Text style={styles.modalLabel}>
                Amount (₹){isMaterialModal && modalQty && modalRate ? ` = ${modalQty} × ${modalRate}` : ''}
              </Text>
              <TextInput style={styles.modalInput} value={modalAmount} onChangeText={setModalAmount}
                keyboardType="numeric" placeholder="0" />

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleAddEntry}>
                  <Text style={styles.saveBtnText}>
                    {modalType === 'quotation' ? 'Save' : 'Add'}
                  </Text>
                </TouchableOpacity>
              </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Batch Material Modal */}
      <Modal visible={batchModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'android' ? 80 : 0}
          >
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
              <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Add Materials</Text>

              <Text style={styles.modalLabel}>Date (YYYY-MM-DD)</Text>
              <TextInput style={styles.modalInput} value={batchDate} onChangeText={setBatchDate}
                placeholder="2026-03-10" />

              <View style={styles.creditToggleRow}>
                <TouchableOpacity
                  style={[styles.creditToggle, !batchIsCredit && styles.creditToggleActive]}
                  onPress={() => setBatchIsCredit(false)}>
                  <Text style={[styles.creditToggleText, !batchIsCredit && styles.creditToggleTextActive]}>💰 Paid</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.creditToggle, batchIsCredit && styles.creditToggleCreditActive]}
                  onPress={() => setBatchIsCredit(true)}>
                  <Text style={[styles.creditToggleText, batchIsCredit && styles.creditToggleTextActive]}>🏪 Credit</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.batchHeader}>
                <Text style={[styles.batchHeaderText, { flex: 2 }]}>Material</Text>
                <Text style={[styles.batchHeaderText, { flex: 1 }]}>Qty</Text>
                <Text style={[styles.batchHeaderText, { flex: 1 }]}>Rate</Text>
                <Text style={[styles.batchHeaderText, { flex: 1, textAlign: 'right' }]}>Total</Text>
              </View>

              {batchRows.map((row, idx) => {
                const q = parseFloat(row.qty) || 0;
                const r = parseFloat(row.rate) || 0;
                const total = q * r;
                return (
                  <View key={row.name} style={styles.batchRow}>
                    <Text style={[styles.batchMaterialName, { flex: 2 }]}>{row.name}</Text>
                    <TextInput
                      style={[styles.batchInput, { flex: 1 }]}
                      value={row.qty}
                      onChangeText={(v) => updateBatchRow(idx, 'qty', v)}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                    <TextInput
                      style={[styles.batchInput, { flex: 1 }]}
                      value={row.rate}
                      onChangeText={(v) => updateBatchRow(idx, 'rate', v)}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                    <Text style={[styles.batchTotal, { flex: 1 }]}>{total > 0 ? formatCurrency(total) : '-'}</Text>
                  </View>
                );
              })}

              {/* Other custom material */}
              <View style={styles.batchOtherSection}>
                <Text style={styles.batchOtherTitle}>Other Material</Text>
                <TextInput
                  style={styles.modalInput}
                  value={batchOtherName}
                  onChangeText={setBatchOtherName}
                  placeholder="Material name"
                />
                <View style={styles.batchRow}>
                  <Text style={[styles.batchMaterialName, { flex: 2 }]}>{batchOtherName || 'Other'}</Text>
                  <TextInput
                    style={[styles.batchInput, { flex: 1 }]}
                    value={batchOtherQty}
                    onChangeText={setBatchOtherQty}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                  <TextInput
                    style={[styles.batchInput, { flex: 1 }]}
                    value={batchOtherRate}
                    onChangeText={setBatchOtherRate}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                  <Text style={[styles.batchTotal, { flex: 1 }]}>
                    {(parseFloat(batchOtherQty) || 0) * (parseFloat(batchOtherRate) || 0) > 0
                      ? formatCurrency((parseFloat(batchOtherQty) || 0) * (parseFloat(batchOtherRate) || 0))
                      : '-'}
                  </Text>
                </View>
              </View>

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setBatchModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleBatchSave}>
                  <Text style={styles.saveBtnText}>Save All</Text>
                </TouchableOpacity>
              </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
      </>
    );
  }
}

function InfoRow({ label, value, bold, color }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, bold && { fontWeight: '700' }]}>{label}</Text>
      <Text style={[
        styles.infoValue,
        bold && { fontWeight: '700' },
        color ? { color } : bold ? { color: '#00897b' } : null,
      ]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa' },
  list: { padding: 16, paddingBottom: 20 },
  empty: { textAlign: 'center', color: '#999', marginTop: 60, fontSize: 15 },

  // ── Section headers ─────────────────────────────────────
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 4,
  },
  sectionHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#e65100',
  },
  sectionHeaderCount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#e65100',
    backgroundColor: '#fff3e0',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
  },

  // ── Compact list cards ──────────────────────────────────
  listCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  listCardFinished: {
    borderWidth: 1.5,
    borderColor: '#4caf50',
    backgroundColor: '#f9fff9',
  },
  listCardLeft: { flex: 1 },
  listCardName: { fontSize: 16, fontWeight: '700', color: '#222', marginBottom: 2 },
  listCardDates: { fontSize: 11, color: '#888', marginTop: 1 },
  listCardFinishedBadge: { fontSize: 11, color: '#2e7d32', marginTop: 2 },
  listCardRight: { alignItems: 'flex-end', marginRight: 8 },
  listCardBillLabel: { fontSize: 10, color: '#888', fontWeight: '600' },
  listCardBillValue: { fontSize: 16, fontWeight: '800', color: '#00897b' },
  listCardPL: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  listCardChevron: { fontSize: 24, color: '#bbb', fontWeight: '300' },

  // ── Detail header ───────────────────────────────────────
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 12,
    elevation: 2,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  backBtn: { paddingHorizontal: 8, paddingVertical: 4, width: 60 },
  backBtnText: { fontSize: 17, color: '#1a73e8', fontWeight: '600' },
  detailHeaderTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: '#222',
  },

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
  cardFinished: {
    borderWidth: 2,
    borderColor: '#4caf50',
    backgroundColor: '#f9fff9',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  name: { fontSize: 18, fontWeight: '700', color: '#222' },
  finishedBadge: { fontSize: 12, color: '#2e7d32', marginTop: 2 },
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
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
    backgroundColor: '#fafafa',
    borderRadius: 4,
    marginVertical: 1,
  },
  entryDate: { fontSize: 12, color: '#777' },
  entryLabel: { fontSize: 12, color: '#555' },
  entryMeta: { fontSize: 10, color: '#999', marginTop: 1 },
  entryAmount: { fontSize: 12, color: '#333', fontWeight: '600' },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 6,
    paddingHorizontal: 4,
  },
  presetChip: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  presetChipText: { fontSize: 10, fontWeight: '600', color: '#1565c0' },
  profitSection: {
    backgroundColor: '#f8f9ff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  pdfBtn: {
    flex: 1,
    backgroundColor: '#e0f2f1',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  pdfBtnText: { color: '#00897b', fontWeight: '600', fontSize: 14 },
  finishBtn: {
    flex: 1,
    backgroundColor: '#fff3e0',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  finishBtnActive: { backgroundColor: '#e8f5e9' },
  finishBtnText: { color: '#e65100', fontWeight: '600', fontSize: 14 },
  finishBtnTextActive: { color: '#2e7d32' },
  resetBtn: {
    marginTop: 8,
    backgroundColor: '#fff8e1',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ffd54f',
  },
  resetBtnText: { color: '#b26a00', fontWeight: '700', fontSize: 13 },
  closePermBtn: {
    marginTop: 8,
    backgroundColor: '#fce4ec',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e57373',
  },
  closePermBtnText: { color: '#b71c1c', fontWeight: '700', fontSize: 14 },
  finishedBanner: {
    backgroundColor: '#e8f5e9',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  finishedBannerText: { fontSize: 13, fontWeight: '700', color: '#2e7d32' },
  closedBanner: {
    backgroundColor: '#fce4ec',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#e57373',
  },
  closedBannerText: { fontSize: 13, fontWeight: '700', color: '#b71c1c' },
  listCardClosed: {
    borderWidth: 1.5,
    borderColor: '#e57373',
    backgroundColor: '#fff8f8',
  },
  listCardClosedBadge: { fontSize: 11, color: '#b71c1c', marginTop: 2, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#eee', marginVertical: 10 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    flex: 1,
  },
  infoLabel: { fontSize: 14, color: '#555' },
  infoValue: { fontSize: 14, color: '#222' },
  qtyRateRow: { flexDirection: 'row', marginTop: 4 },
  creditBadge: {
    fontSize: 9,
    fontWeight: '700',
    color: '#c62828',
    backgroundColor: '#fce4ec',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  shopSection: {
    backgroundColor: '#fff8f8',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#ffcdd2',
  },
  creditToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  creditToggle: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  creditToggleActive: { backgroundColor: '#e8f5e9' },
  creditToggleCreditActive: { backgroundColor: '#fce4ec' },
  creditToggleText: { fontSize: 13, fontWeight: '600', color: '#777' },
  creditToggleTextActive: { color: '#222', fontWeight: '700' },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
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
  // Batch modal styles
  batchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  batchHeaderText: { fontSize: 11, fontWeight: '700', color: '#888', textTransform: 'uppercase' },
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  batchMaterialName: { fontSize: 12, fontWeight: '600', color: '#333' },
  batchInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 13,
    textAlign: 'center',
    backgroundColor: '#fafafa',
  },
  batchTotal: { fontSize: 12, fontWeight: '600', color: '#00897b', textAlign: 'right' },
  batchOtherSection: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  batchOtherTitle: { fontSize: 13, fontWeight: '700', color: '#555', marginBottom: 6 },
});
