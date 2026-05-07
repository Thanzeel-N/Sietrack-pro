import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { getStaffList, updateSite } from '../storage/realmStorage';

export default function AssignStaffScreen({ route, navigation }) {
  const site = route.params.site;
  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState(site.assignedStaff || []);

  useEffect(() => {
    (async () => {
      const list = await getStaffList();
      setStaff(list);
    })();
  }, []);

  const toggle = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    await updateSite({ ...site, assignedStaff: selected });
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Assign Staff to {site.siteName}</Text>
      <FlatList
        data={staff}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const isSelected = selected.includes(item.id);
          return (
            <TouchableOpacity
              style={[styles.row, isSelected && styles.rowSelected]}
              onPress={() => toggle(item.id)}
            >
              <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                {isSelected && <Text style={styles.check}>✓</Text>}
              </View>
              <View>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.detail}>₹{item.dailySalary}/day</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveBtnText}>Save ({selected.length} selected)</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 60 },
  heading: { fontSize: 20, fontWeight: '700', color: '#222', padding: 20, paddingBottom: 10 },
  list: { paddingHorizontal: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    gap: 14,
    elevation: 1,
  },
  rowSelected: { backgroundColor: '#e8f0fe', borderColor: '#1a73e8', borderWidth: 1 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: { backgroundColor: '#1a73e8', borderColor: '#1a73e8' },
  check: { color: '#fff', fontWeight: '700', fontSize: 14 },
  name: { fontSize: 16, fontWeight: '600', color: '#333' },
  detail: { fontSize: 13, color: '#666' },
  saveBtn: {
    backgroundColor: '#1a73e8',
    margin: 16,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
