import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { showAlert } from '../utils/alert';
import { useFocusEffect } from '@react-navigation/native';
import { getSiteList, deleteSite } from '../storage/realmStorage';
import SiteCard from '../components/SiteCard';

export default function SiteListScreen({ navigation }) {
  const [sites, setSites] = useState([]);

  const loadSites = async () => {
    const list = await getSiteList();
    setSites(list);
  };

  useFocusEffect(useCallback(() => { loadSites(); }, []));

  const handleDelete = (id) => {
    showAlert('Delete Site', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteSite(id);
          loadSites();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={sites}
        keyExtractor={(item) => item.siteId}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No sites created yet. Tap + to add.</Text>
        }
        renderItem={({ item }) => (
          <SiteCard
            site={item}
            onPress={(s) => navigation.navigate('CreateSite', { site: s })}
            onDelete={handleDelete}
          />
        )}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('CreateSite', {})}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 60 },
  list: { padding: 16, paddingBottom: 80 },
  empty: { textAlign: 'center', color: '#999', marginTop: 60, fontSize: 15 },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ff9800',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
  },
  fabText: { color: '#fff', fontSize: 28, fontWeight: '300', marginTop: -2 },
});
