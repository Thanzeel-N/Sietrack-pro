import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getStaffList, getAttendanceByMonth } from '../storage/asyncStorage';
import { calculateStaffMonthlySalary, formatCurrency } from '../utils/calculations';
import { exportStaffReportPDF } from '../services/pdfService';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function StaffReportScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [staff, setStaff] = useState([]);
  const [reports, setReports] = useState([]);

  const loadData = async () => {
    const staffList = await getStaffList();
    const records = await getAttendanceByMonth(year, month);
    const result = staffList.map((s) => {
      const staffRecords = records.filter((r) => r.staffId === s.id);
      const summary = calculateStaffMonthlySalary(s.dailySalary, staffRecords);
      return { staff: s, summary };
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
    });
  };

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
        data={reports}
        keyExtractor={(item) => item.staff.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No staff data available.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.name}>{item.staff.name}</Text>
              <TouchableOpacity
                style={styles.pdfBtn}
                onPress={() => handleExport(item)}
              >
                <Text style={styles.pdfBtnText}>📄 PDF</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.row}>
              <Stat label="Present" value={item.summary.presentDays} color="#4caf50" />
              <Stat label="Half Day" value={item.summary.halfDays} color="#ff9800" />
              <Stat label="Absent" value={item.summary.absentDays} color="#f44336" />
            </View>

            <View style={styles.divider} />

            <InfoRow label="Base Salary" value={formatCurrency(item.summary.totalBase)} />
            <InfoRow label="OT Hours" value={String(item.summary.totalOTHours)} />
            <InfoRow label="OT Pay" value={formatCurrency(item.summary.totalOT)} />
            <InfoRow label="Travel Allowance" value={formatCurrency(item.summary.totalTA)} />

            <View style={styles.divider} />
            <InfoRow
              label="Total Salary"
              value={formatCurrency(item.summary.totalSalary)}
              bold
            />
          </View>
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

function InfoRow({ label, value, bold }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, bold && { fontWeight: '700' }]}>{label}</Text>
      <Text style={[styles.infoValue, bold && { fontWeight: '700', color: '#1a73e8' }]}>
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
    marginBottom: 12,
  },
  name: { fontSize: 18, fontWeight: '700', color: '#222' },
  pdfBtn: {
    backgroundColor: '#e8f0fe',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pdfBtnText: { color: '#1a73e8', fontWeight: '600', fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 8 },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#eee', marginVertical: 10 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  infoLabel: { fontSize: 14, color: '#555' },
  infoValue: { fontSize: 14, color: '#222' },
});
