import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { showAlert } from '../utils/alert';
import { useFocusEffect } from '@react-navigation/native';
import { getStaffList, getSiteList, getScheduleByDate, saveScheduleByDate } from '../storage/realmStorage';
import { getTodayString } from '../utils/calculations';
import { exportSchedulePDF } from '../services/pdfService';

export default function ScheduleSiteScreen() {
  const [date, setDate] = useState(getTodayString());
  const [staff, setStaff] = useState([]);
  const [sites, setSites] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const loadData = async () => {
    const staffList = await getStaffList();
    const siteList = await getSiteList();
    const schedule = await getScheduleByDate(date);
    setStaff(staffList);
    setSites(siteList);
    setAssignments(schedule.assignments || []);
  };

  useFocusEffect(useCallback(() => { loadData(); }, [date]));

  const changeDate = (offset) => {
    const d = new Date(date);
    d.setDate(d.getDate() + offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setDate(`${y}-${m}-${day}`);
  };

  const getStaffSiteId = (staffId) => {
    const entry = assignments.find((a) => a.staffId === staffId);
    return entry ? entry.siteId : null;
  };

  const isPast = date < getTodayString();

  const assignStaffToSite = (staffId, siteId) => {
    if (isPast) return;
    setAssignments((prev) => {
      const filtered = prev.filter((a) => a.staffId !== staffId);
      if (siteId) filtered.push({ staffId, siteId });
      return filtered;
    });
  };

  const handleSave = async () => {
    if (isPast) return;
    await saveScheduleByDate({ date, assignments });
    showAlert('Saved', `Schedule for ${date} saved.`);
  };

  const getSiteName = (siteId) => {
    const site = sites.find((s) => s.siteId === siteId);
    return site ? site.siteName : '';
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return `${days[d.getDay()]}, ${dateStr}`;
  };

  // Group assignments by site for summary
  const siteSummary = sites
    .map((site) => {
      const staffIds = assignments.filter((a) => a.siteId === site.siteId).map((a) => a.staffId);
      const staffNames = staffIds.map((id) => {
        const s = staff.find((st) => st.id === id);
        return s ? s.name : '';
      }).filter(Boolean);
      return { site, staffNames };
    })
    .filter((s) => s.staffNames.length > 0);

  const handleExport = async () => {
    const pdfData = siteSummary.map((s) => ({
      siteName: s.site.siteName,
      staffNames: s.staffNames,
    }));
    await exportSchedulePDF({ date, siteSummary: pdfData });
  };

  return (
    <View style={styles.container}>
      {/* Date navigation */}
      <View style={styles.dateNav}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.dateText}>{formatDate(date)}</Text>
        <TouchableOpacity onPress={() => changeDate(1)} style={styles.navBtn}>
          <Text style={styles.navBtnText}>▶</Text>
        </TouchableOpacity>
      </View>

      {/* Read-only banner for past dates */}
      {isPast && (
        <View style={styles.pastBanner}>
          <Text style={styles.pastBannerText}>📅 Past date — view only</Text>
        </View>
      )}

      {/* Site summary */}
      {siteSummary.length > 0 && (
        <View style={styles.summarySection}>
          {siteSummary.map((s) => (
            <View key={s.site.siteId} style={styles.summaryCard}>
              <Text style={styles.summarySiteName}>🏗️ {s.site.siteName}</Text>
              <Text style={styles.summaryStaff}>{s.staffNames.join(', ')} ({s.staffNames.length})</Text>
            </View>
          ))}
        </View>
      )}

      {/* Staff list with site picker */}
      <FlatList
        data={staff}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No staff found.</Text>}
        renderItem={({ item }) => {
          const currentSiteId = getStaffSiteId(item.id);
          return (
            <View style={styles.staffCard}>
              <View style={styles.staffInfo}>
                <Text style={styles.staffName}>{item.name}</Text>
                {currentSiteId ? (
                  <Text style={styles.assignedSite}>→ {getSiteName(currentSiteId)}</Text>
                ) : (
                  <Text style={styles.unassigned}>Not assigned</Text>
                )}
              </View>
              <View style={styles.siteChips}>
                {!isPast && currentSiteId && (
                  <TouchableOpacity
                    style={styles.clearChip}
                    onPress={() => assignStaffToSite(item.id, null)}
                  >
                    <Text style={styles.clearChipText}>✕</Text>
                  </TouchableOpacity>
                )}
                {sites.filter((s) => !s.isFinished && (!s.startDate || s.startDate <= date)).map((site) => {
                  const isActive = currentSiteId === site.siteId;
                  return (
                    <TouchableOpacity
                      key={site.siteId}
                      style={[styles.siteChip, isActive && styles.siteChipActive, isPast && styles.siteChipDisabled]}
                      onPress={() => !isPast && assignStaffToSite(item.id, isActive ? null : site.siteId)}
                    >
                      <Text style={[styles.siteChipText, isActive && styles.siteChipTextActive]}>
                        {site.siteName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        }}
      />

      {/* Save & Export buttons */}
      <View style={styles.bottomRow}>
        {!isPast && (
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Text style={styles.saveBtnText}>💾 Save</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
          <Text style={styles.exportBtnText}>📄 PDF</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 60 },
  dateNav: {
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
  dateText: { fontSize: 16, fontWeight: '600', color: '#333' },
  summarySection: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  summaryCard: {
    backgroundColor: '#e3f2fd',
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
  },
  summarySiteName: { fontSize: 14, fontWeight: '700', color: '#1565c0' },
  summaryStaff: { fontSize: 12, color: '#555', marginTop: 2 },
  list: { padding: 16, paddingBottom: 80 },
  empty: { textAlign: 'center', color: '#999', marginTop: 60, fontSize: 15 },
  staffCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  staffInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  staffName: { fontSize: 15, fontWeight: '700', color: '#222' },
  assignedSite: { fontSize: 12, fontWeight: '600', color: '#1565c0' },
  unassigned: { fontSize: 12, color: '#aaa' },
  siteChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  siteChip: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  siteChipActive: {
    backgroundColor: '#1a73e8',
  },
  siteChipDisabled: {
    opacity: 0.45,
  },
  pastBanner: {
    backgroundColor: '#fff3e0',
    paddingVertical: 6,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#ffe0b2',
  },
  pastBannerText: { fontSize: 13, color: '#e65100', fontWeight: '600' },
  siteChipText: { fontSize: 11, fontWeight: '600', color: '#555' },
  siteChipTextActive: { color: '#fff' },
  clearChip: {
    backgroundColor: '#ffcdd2',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  clearChipText: { fontSize: 11, fontWeight: '700', color: '#c62828' },
  saveBtn: {
    flex: 1,
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 4,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  exportBtn: {
    flex: 1,
    backgroundColor: '#e0f2f1',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 4,
  },
  exportBtnText: { color: '#00897b', fontSize: 16, fontWeight: '700' },
  bottomRow: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 10,
  },
});
