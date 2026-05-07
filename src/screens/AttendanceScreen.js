import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getStaffList, getAttendanceByDate, getAttendanceByMonth, upsertAttendance, getSiteList, getAttendanceRecords, updateSite } from '../storage/realmStorage';
import { getTodayString } from '../utils/calculations';
import AttendanceCard from '../components/AttendanceCard';

export default function AttendanceScreen() {
  const [staff, setStaff] = useState([]);
  const [sites, setSites] = useState([]);
  const [records, setRecords] = useState({});
  const [date, setDate] = useState(getTodayString());
  const [latestSites, setLatestSites] = useState({}); // staffId -> last siteName
  const [latestTaRates, setLatestTaRates] = useState({}); // staffId -> last taRate
  const [loading, setLoading] = useState(true);

  const loadData = async (currentDate) => {
    setLoading(true);
    const [staffList, dayRecords, siteList, allRecords] = await Promise.all([
      getStaffList(),
      getAttendanceByDate(currentDate),
      getSiteList(),
      getAttendanceRecords(),
    ]);
    const map = {};
    dayRecords.forEach((r) => { map[r.staffId] = r; });

    // Build latest site and taRate map: for each staff, find their most recent record with a siteName/taRate
    const siteMap = {};
    const taRateMap = {};
    const sorted = [...allRecords].sort((a, b) => b.date.localeCompare(a.date));
    staffList.forEach((s) => {
      const latestSiteRec = sorted.find((r) => r.staffId === s.id && r.siteName);
      if (latestSiteRec) siteMap[s.id] = latestSiteRec.siteName;

      const latestTaRec = sorted.find((r) => r.staffId === s.id && r.taRate);
      if (latestTaRec) taRateMap[s.id] = latestTaRec.taRate;
    });

    setStaff(staffList);
    setRecords(map);
    setSites(siteList);
    setLatestSites(siteMap);
    setLatestTaRates(taRateMap);
    setLoading(false);
  };

  useFocusEffect(useCallback(() => { loadData(date); }, [date]));

  const handleUpdate = async (data) => {
    const record = { ...data, date };
    await upsertAttendance(record);
    setRecords((prev) => ({ ...prev, [data.staffId]: record }));
    // Update latest site if changed
    if (data.siteName) {
      setLatestSites((prev) => ({ ...prev, [data.staffId]: data.siteName }));
      // Auto-assign staff to site when site is selected
      const selectedSite = sites.find((s) => s.siteName === data.siteName);
      if (selectedSite && !selectedSite.assignedStaff?.includes(data.staffId)) {
        selectedSite.assignedStaff = [...(selectedSite.assignedStaff || []), data.staffId];
        await updateSite(selectedSite);
      }
    }
    // Update latest TA rate if changed
    if (data.taRate) {
      setLatestTaRates((prev) => ({ ...prev, [data.staffId]: data.taRate }));
    }
  };

  const isToday = date === getTodayString();

  const changeDate = (offset) => {
    // Don't allow going beyond today
    if (offset > 0 && isToday) return;
    const d = new Date(date);
    d.setDate(d.getDate() + offset);
    const newDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    // Extra safety: don't go past today
    if (newDate > getTodayString()) return;
    setLoading(true);
    setDate(newDate);
  };

  const formatDisplayDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'android' ? 80 : 0}
    >
    <View style={styles.container}>
      {/* Date Navigation */}
      <View style={styles.dateNav}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateBtn}>
          <Text style={styles.dateBtnText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.dateText}>{formatDisplayDate(date)}</Text>
        <TouchableOpacity
          onPress={() => changeDate(1)}
          style={styles.dateBtn}
          disabled={isToday}
        >
          <Text style={[styles.dateBtnText, isToday && { color: '#ccc' }]}>▶</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1a73e8" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={staff}
          keyExtractor={(item) => `${item.id}_${date}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>No staff found. Add staff first.</Text>
          }
          renderItem={({ item }) => (
            <AttendanceCard
              staff={item}
              record={records[item.id]}
              onUpdate={handleUpdate}
              sites={sites}
              defaultSiteName={latestSites[item.id] || ''}
              defaultTaRate={latestTaRates[item.id] || ''}
            />
          )}
        />      
      )}
    </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 0 },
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
