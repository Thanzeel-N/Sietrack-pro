import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getStaffList, getAttendanceByDate, upsertAttendance } from '../storage/asyncStorage';
import { getTodayString } from '../utils/calculations';
import AttendanceCard from '../components/AttendanceCard';

export default function AttendanceScreen() {
  const [staff, setStaff] = useState([]);
  const [records, setRecords] = useState({});
  const [date, setDate] = useState(getTodayString());

  const loadData = async () => {
    const staffList = await getStaffList();
    const dayRecords = await getAttendanceByDate(date);
    const map = {};
    dayRecords.forEach((r) => { map[r.staffId] = r; });
    setStaff(staffList);
    setRecords(map);
  };

  useFocusEffect(useCallback(() => { loadData(); }, [date]));

  const handleUpdate = async (data) => {
    const record = { ...data, date };
    await upsertAttendance(record);
    setRecords((prev) => ({ ...prev, [data.staffId]: record }));
  };

  const changeDate = (offset) => {
    const d = new Date(date);
    d.setDate(d.getDate() + offset);
    const newDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setDate(newDate);
  };

  const formatDisplayDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <View style={styles.container}>
      {/* Date Navigation */}
      <View style={styles.dateNav}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateBtn}>
          <Text style={styles.dateBtnText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.dateText}>{formatDisplayDate(date)}</Text>
        <TouchableOpacity onPress={() => changeDate(1)} style={styles.dateBtn}>
          <Text style={styles.dateBtnText}>▶</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={staff}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No staff found. Add staff first.</Text>
        }
        renderItem={({ item }) => (
          <AttendanceCard
            staff={item}
            record={records[item.id]}
            onUpdate={handleUpdate}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa' },
  dateNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    elevation: 2,
  },
  dateBtn: { padding: 8 },
  dateBtnText: { fontSize: 18, color: '#1a73e8', fontWeight: '700' },
  dateText: { fontSize: 16, fontWeight: '600', color: '#333' },
  list: { padding: 16, paddingBottom: 20 },
  empty: { textAlign: 'center', color: '#999', marginTop: 60, fontSize: 15 },
});
