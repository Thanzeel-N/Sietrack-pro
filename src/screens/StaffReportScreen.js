import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Dimensions,
} from 'react-native';
import { showError } from '../utils/alert';
import { useFocusEffect } from '@react-navigation/native';
import { getStaffList, getAttendanceByMonth } from '../storage/realmStorage';
import { calculateStaffMonthlySalary, formatCurrency } from '../utils/calculations';
import { exportStaffReportPDF, exportAllStaffReportPDF } from '../services/pdfService';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function StaffReportScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [staff, setStaff] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  const loadData = async () => {
    const staffList = await getStaffList();
    const records = await getAttendanceByMonth(year, month);
    const result = staffList.map((s) => {
      const staffRecords = records.filter((r) => r.staffId === s.id);
      const summary = calculateStaffMonthlySalary(s.dailySalary, staffRecords);
      return { staff: s, summary, records: staffRecords };
    });
    setStaff(staffList);
    setReports(result);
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

  const handleExport = async (report) => {
    await exportStaffReportPDF({
      staffName: report.staff.name,
      dailySalary: report.staff.dailySalary,
      monthLabel: `${MONTHS[month - 1]} ${year}`,
      summary: report.summary,
      records: report.records,
      year,
      month,
    });
  };

  const handleExportAll = async () => {
    if (reports.length === 0) {
      showError('No Data', 'No staff data available for this month.');
      return;
    }
    await exportAllStaffReportPDF({
      reports,
      monthLabel: `${MONTHS[month - 1]} ${year}`,
    });
  };

  const openModal = (report) => {
    setSelectedReport(report);
    setModalVisible(true);
  };

  const grandTotals = reports.reduce(
    (acc, r) => ({
      totalSalary: acc.totalSalary + r.summary.totalSalary,
      totalBase: acc.totalBase + r.summary.totalBase,
      totalOT: acc.totalOT + r.summary.totalOT,
      totalTA: acc.totalTA + r.summary.totalTA,
      totalKm: acc.totalKm + (r.summary.totalKm || 0),
      totalAdvance: acc.totalAdvance + (r.summary.totalAdvance || 0),
      totalSitePurchase: acc.totalSitePurchase + (r.summary.totalSitePurchase || 0),
    }),
    { totalSalary: 0, totalBase: 0, totalOT: 0, totalTA: 0, totalKm: 0, totalAdvance: 0, totalSitePurchase: 0 }
  );

  // Build calendar for modal
  const renderCalendar = (staffRecords) => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
    const dayMap = {};
    const otMap = {};
    (staffRecords || []).forEach((r) => {
      const day = parseInt(r.date.split('-')[2], 10);
      dayMap[day] = r.status;
      if (r.otHours) otMap[day] = r.otHours;
    });

    const cells = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);

    return (
      <View style={styles.calendarWrap}>
        <View style={styles.calRow}>
          {DAY_NAMES.map((d, i) => (
            <View key={i} style={styles.calHeaderCell}>
              <Text style={styles.calHeaderText}>{d}</Text>
            </View>
          ))}
        </View>
        <View style={styles.calGrid}>
          {cells.map((day, idx) => {
            if (day === null) return <View key={`e-${idx}`} style={styles.calCell} />;
            const status = dayMap[day];
            const ot = otMap[day];
            const bg = status === 'Present' ? '#4caf50'
              : status === 'Half Day' ? '#ff9800'
                : status === 'Absent' ? '#f44336'
                  : '#f0f0f0';
            const textColor = status ? '#fff' : '#aaa';
            return (
              <View key={day} style={[styles.calCell, { backgroundColor: bg, borderRadius: 6 }]}>
                <Text style={[styles.calDayText, { color: textColor }]}>{day}</Text>
                {ot > 0 && <Text style={styles.calOtText}>{ot}</Text>}
              </View>
            );
          })}
        </View>
        <View style={styles.legendRow}>
          <LegendDot color="#4caf50" label="Present" />
          <LegendDot color="#ff9800" label="Half Day" />
          <LegendDot color="#f44336" label="Absent" />
          <LegendDot color="#f0f0f0" label="No data" />
        </View>
      </View>
    );
  };

  const renderModal = () => {
    if (!selectedReport) return null;
    const r = selectedReport;
    return (
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalName}>{r.staff.name}</Text>
                  <Text style={styles.modalSalary}>₹{r.staff.dailySalary}/day</Text>
                </View>
                <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                  <Text style={styles.closeBtnText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Calendar */}
              <Text style={styles.modalSection}>Attendance Calendar</Text>
              {renderCalendar(r.records)}

              {/* Stats */}
              <View style={styles.statsRow}>
                <StatBadge label="Present" value={r.summary.presentDays} color="#4caf50" />
                <StatBadge label="Half Day" value={r.summary.halfDays} color="#ff9800" />
                <StatBadge label="Absent" value={r.summary.absentDays} color="#f44336" />
              </View>

              {/* Earnings */}
              <Text style={styles.modalSection}>Earnings</Text>
              <View style={styles.infoCard}>
                <InfoRow label="Base Salary" value={formatCurrency(r.summary.totalBase)} />
                <InfoRow label="OT Hours" value={String(r.summary.totalOTHours)} />
                <InfoRow label="OT Pay" value={formatCurrency(r.summary.totalOT)} />
                <InfoRow label="Total KM Travelled" value={`${r.summary.totalKm || 0} km`} />
                <InfoRow label="Travel Allowance" value={formatCurrency(r.summary.totalTA)} />
                {(r.summary.totalSitePurchase || 0) > 0 && (
                  <InfoRow label="Site Purchase (+)" value={formatCurrency(r.summary.totalSitePurchase)} color="#6a1b9a" />
                )}
                {(r.summary.totalAdvance || 0) > 0 && (
                  <InfoRow label="Advance (−)" value={formatCurrency(r.summary.totalAdvance)} color="#e65100" />
                )}
                <View style={styles.divider} />
                <InfoRow label="Net Salary" value={formatCurrency(r.summary.totalSalary)} bold />
              </View>

              {/* Daily Log */}
              {r.records && r.records.length > 0 && (
                <>
                  <Text style={styles.modalSection}>Daily Log</Text>
                  <View style={styles.infoCard}>
                    {r.records
                      .sort((a, b) => a.date.localeCompare(b.date))
                      .map((rec) => (
                        <View key={rec.date} style={styles.dailyRow}>
                          <Text style={styles.dailyDate}>
                            {new Date(rec.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                          </Text>
                          <Text style={[styles.dailyStatus, {
                            color: rec.status === 'Present' ? '#4caf50' : rec.status === 'Half Day' ? '#ff9800' : '#f44336',
                          }]}>
                            {rec.status === 'Present' ? 'P' : rec.status === 'Half Day' ? 'H' : 'A'}
                          </Text>
                          <Text style={styles.dailySite} numberOfLines={1}>
                            {rec.siteName || '—'}
                          </Text>
                          {rec.sitePurchaseAmount > 0 && (
                            <Text style={[styles.dailyAdvance, { color: '#6a1b9a' }]}>
                              +₹{rec.sitePurchaseAmount}{rec.sitePurchaseNote ? ` (${rec.sitePurchaseNote})` : ''}
                            </Text>
                          )}
                          {rec.advance > 0 && (
                            <Text style={styles.dailyAdvance}>₹{rec.advance}</Text>
                          )}
                        </View>
                      ))}
                  </View>
                </>
              )}

              {/* Export Button */}
              <TouchableOpacity
                style={styles.modalExportBtn}
                onPress={() => handleExport(r)}
              >
                <Text style={styles.modalExportBtnText}>📄 Export PDF</Text>
              </TouchableOpacity>

              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={styles.container}>
      {renderModal()}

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

      {/* Grand Total Bar */}
      {reports.length > 0 && (
        <View style={styles.grandTotalBar}>
          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>All Staff Total</Text>
            <Text style={styles.grandTotalValue}>{formatCurrency(grandTotals.totalSalary)}</Text>
          </View>
          <View style={styles.grandSubRow}>
            <Text style={styles.grandSubText}>Base: {formatCurrency(grandTotals.totalBase)}</Text>
            <Text style={styles.grandSubText}>OT: {formatCurrency(grandTotals.totalOT)}</Text>
            <Text style={styles.grandSubText}>TA: {formatCurrency(grandTotals.totalTA)}</Text>
            {grandTotals.totalKm > 0 && (
              <Text style={styles.grandSubText}>KM: {grandTotals.totalKm} km</Text>
            )}
            {grandTotals.totalSitePurchase > 0 && (
              <Text style={[styles.grandSubText, { color: '#ce93d8' }]}>Purchase: {formatCurrency(grandTotals.totalSitePurchase)}</Text>
            )}
            {grandTotals.totalAdvance > 0 && (
              <Text style={[styles.grandSubText, { color: '#ffab91' }]}>Adv: {formatCurrency(grandTotals.totalAdvance)}</Text>
            )}
          </View>
          <TouchableOpacity style={styles.printAllBtn} onPress={handleExportAll}>
            <Text style={styles.printAllBtnText}>📄 Print All Staff Report</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={reports}
        keyExtractor={(item) => item.staff.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No staff data available.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => openModal(item)} activeOpacity={0.7}>
            <View style={styles.cardHeader}>
              <Text style={styles.name}>{item.staff.name}</Text>
              <Text style={styles.netBadge}>{formatCurrency(item.summary.totalSalary)}</Text>
            </View>
            <View style={styles.row}>
              <Stat label="Present" value={item.summary.presentDays} color="#4caf50" />
              <Stat label="Half Day" value={item.summary.halfDays} color="#ff9800" />
              <Stat label="Absent" value={item.summary.absentDays} color="#f44336" />
              {(item.summary.totalKm || 0) > 0 && (
                <Stat label="KM" value={item.summary.totalKm} color="#1a73e8" />
              )}
            </View>
            <Text style={styles.tapHint}>Tap for details</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

function Stat({ label, value, color }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function StatBadge({ label, value, color }) {
  return (
    <View style={[styles.statBadge, { backgroundColor: color + '18' }]}>
      <Text style={[styles.statBadgeValue, { color }]}>{value}</Text>
      <Text style={styles.statBadgeLabel}>{label}</Text>
    </View>
  );
}

function LegendDot({ color, label }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function InfoRow({ label, value, bold, color }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, bold && { fontWeight: '700' }]}>{label}</Text>
      <Text style={[styles.infoValue, bold && { fontWeight: '700', color: color || '#1a73e8' }, color && { color }]}>
        {value}
      </Text>
    </View>
  );
}

const { width: SCREEN_W } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 60 },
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
  grandTotalBar: {
    backgroundColor: '#1a73e8',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 16,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  grandTotalLabel: { fontSize: 15, fontWeight: '600', color: '#ffffffcc' },
  grandTotalValue: { fontSize: 20, fontWeight: '800', color: '#fff' },
  grandSubRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 6,
  },
  grandSubText: { fontSize: 11, color: '#ffffffaa' },
  printAllBtn: {
    backgroundColor: '#ffffff33',
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  printAllBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  list: { padding: 16, paddingBottom: 20 },
  empty: { textAlign: 'center', color: '#999', marginTop: 60, fontSize: 15 },

  // Compact card (tappable)
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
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
    marginBottom: 10,
  },
  name: { fontSize: 17, fontWeight: '700', color: '#222' },
  netBadge: { fontSize: 15, fontWeight: '700', color: '#1a73e8' },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: '#888', marginTop: 2 },
  tapHint: { textAlign: 'center', fontSize: 11, color: '#bbb', marginTop: 8 },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    padding: 20,
    paddingTop: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalName: { fontSize: 20, fontWeight: '800', color: '#222' },
  modalSalary: { fontSize: 13, color: '#888', marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { fontSize: 18, color: '#666' },
  modalSection: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a73e8',
    marginTop: 16,
    marginBottom: 8,
  },

  // Calendar in modal
  calendarWrap: { marginBottom: 8 },
  calRow: { flexDirection: 'row' },
  calHeaderCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  calHeaderText: { fontSize: 11, fontWeight: '700', color: '#888' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  calCell: {
    width: (SCREEN_W - 40 - 18) / 7,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDayText: { fontSize: 12, fontWeight: '600' },
  calOtText: { fontSize: 10, fontWeight: '700', color: '#fd0f06' },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 10, color: '#666' },

  // Stats badges
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  statBadge: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 10,
    paddingVertical: 10,
  },
  statBadgeValue: { fontSize: 20, fontWeight: '800' },
  statBadgeLabel: { fontSize: 10, color: '#888', marginTop: 2 },

  // Info card
  infoCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  infoLabel: { fontSize: 14, color: '#555' },
  infoValue: { fontSize: 14, color: '#222' },
  divider: { height: 1, backgroundColor: '#eee', marginVertical: 8 },

  // Daily log
  dailyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  dailyDate: { fontSize: 12, color: '#555', width: 50 },
  dailyStatus: { fontSize: 12, fontWeight: '700', width: 16 },
  dailySite: { fontSize: 12, color: '#333', flex: 1 },
  dailyAdvance: { fontSize: 11, color: '#e65100', fontWeight: '600' },

  modalExportBtn: {
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  modalExportBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
