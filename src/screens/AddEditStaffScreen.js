import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { showError } from '../utils/alert';
import { addStaff, updateStaff } from '../storage/realmStorage';
import { generateId } from '../utils/calculations';

export default function AddEditStaffScreen({ route, navigation }) {
  const existing = route.params?.staff;
  const isEdit = !!existing;

  const [name, setName] = useState(existing?.name || '');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [dailySalary, setDailySalary] = useState(
    existing ? String(existing.dailySalary) : ''
  );

  const handleSave = async () => {
    if (!name.trim()) return showError('Error', 'Please enter staff name.');
    if (!dailySalary.trim() || isNaN(Number(dailySalary)))
      return showError('Error', 'Please enter a valid daily salary.');

    const staffObj = {
      id: existing?.id || generateId(),
      name: name.trim(),
      phone: phone.trim(),
      dailySalary: parseFloat(dailySalary),
    };

    if (isEdit) {
      await updateStaff(staffObj);
    } else {
      await addStaff(staffObj);
    }
    navigation.goBack();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>{isEdit ? 'Edit Staff' : 'Add Staff'}</Text>

      <Text style={styles.label}>Name *</Text>
      <TextInput
        style={styles.input}
        placeholder="Staff name"
        value={name}
        onChangeText={setName}
      />

      <Text style={styles.label}>Phone</Text>
      <TextInput
        style={styles.input}
        placeholder="Phone number"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />

      <Text style={styles.label}>Daily Salary (₹) *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 800"
        keyboardType="numeric"
        value={dailySalary}
        onChangeText={setDailySalary}
      />

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveBtnText}>{isEdit ? 'Update' : 'Add Staff'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa', paddingBottom: 60 },
  content: { padding: 20 },
  heading: { fontSize: 24, fontWeight: '700', color: '#222', marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  saveBtn: {
    backgroundColor: '#1a73e8',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 30,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
