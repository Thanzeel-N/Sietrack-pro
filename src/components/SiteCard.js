import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function SiteCard({ site, onPress, onDelete }) {
  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(site)} activeOpacity={0.7}>
      <View style={styles.info}>
        <Text style={styles.name}>{site.siteName}</Text>
        <Text style={styles.detail}>
          👷 {site.assignedStaff?.length || 0} staff assigned
        </Text>
      </View>
      <TouchableOpacity style={styles.deleteBtn} onPress={() => onDelete(site.siteId)}>
        <Text style={styles.delText}>✕</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  info: { flex: 1 },
  name: { fontSize: 17, fontWeight: '700', color: '#222', marginBottom: 4 },
  detail: { fontSize: 13, color: '#666' },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fce4ec',
    justifyContent: 'center',
    alignItems: 'center',
  },
  delText: { color: '#c62828', fontWeight: '700', fontSize: 16 },
});
