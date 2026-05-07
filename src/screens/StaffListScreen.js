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
import { getStaffList, deleteStaff } from '../storage/realmStorage';
import StaffCard from '../components/StaffCard';

export default function StaffListScreen({ navigation }) {
  const [staff, setStaff] = useState([]);

  const loadStaff = async () => {
    const list = await getStaffList();
    setStaff(list);
  };

  useFocusEffect(useCallback(() => { loadStaff(); }, []));

  const handleDelete = (id) => {
    showAlert('Delete Staff', 'Are you sure you want to delete this staff member?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteStaff(id);
          loadStaff();
        },
      },
    ]);
  };

  const handleEdit = (s) => {
    navigation.navigate('AddEditStaff', { staff: s });
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={staff}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No staff added yet. Tap + to add.</Text>
        }
        renderItem={({ item }) => (
          <StaffCard staff={item} onEdit={handleEdit} onDelete={handleDelete} />
        )}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddEditStaff', {})}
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
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  fabText: { color: '#fff', fontSize: 28, fontWeight: '300', marginTop: -2 },
});
