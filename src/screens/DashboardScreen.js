import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getStaffList, getSiteList } from '../storage/realmStorage';

export default function DashboardScreen({ navigation }) {
  const [staffCount, setStaffCount] = useState(0);
  const [siteCount, setSiteCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const staff = await getStaffList();
        const sites = await getSiteList();
        setStaffCount(staff.length);
        setSiteCount(sites.length);
      })();
    }, [])
  );

  const tiles = [
    { title: 'Staff', count: staffCount, icon: '👷', screen: 'StaffList', color: '#1a73e8' },
    { title: 'Attendance', count: null, icon: '📋', screen: 'Attendance', color: '#4caf50' },
    { title: 'Sites', count: siteCount, icon: '🏗️', screen: 'SiteList', color: '#ff9800' },
    { title: 'Staff Report', count: null, icon: '📊', screen: 'StaffReport', color: '#9c27b0' },
    { title: 'Site Bill', count: null, icon: '💰', screen: 'SiteBill', color: '#00897b' },
    { title: 'Schedule Site', count: null, icon: '📅', screen: 'ScheduleSite', color: '#e65100' },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>SiteTrack Pro</Text>
      <Text style={styles.subtitle}>Construction Site Management</Text>

      <View style={styles.grid}>
        {tiles.map((t) => (
          <TouchableOpacity
            key={t.title}
            style={[styles.tile, { borderLeftColor: t.color }]}
            activeOpacity={0.7}
            onPress={() => navigation.navigate(t.screen)}
          >
            <Text style={styles.icon}>{t.icon}</Text>
            <Text style={styles.tileTitle}>{t.title}</Text>
            {t.count !== null && <Text style={styles.tileCount}>{t.count}</Text>}
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 60 },
  content: { padding: 20, paddingTop: 50 },
  heading: { fontSize: 28, fontWeight: '800', color: '#1a73e8' },
  subtitle: { fontSize: 14, color: '#888', marginBottom: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    borderLeftWidth: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  icon: { fontSize: 30, marginBottom: 8 },
  tileTitle: { fontSize: 15, fontWeight: '600', color: '#333' },
  tileCount: { fontSize: 24, fontWeight: '800', color: '#1a73e8', marginTop: 4 },
});
