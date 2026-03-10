import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { addSite, updateSite } from '../storage/asyncStorage';
import { generateId, getTodayString } from '../utils/calculations';

export default function CreateSiteScreen({ route, navigation }) {
  const existing = route.params?.site;
  const isEdit = !!existing;

  const [siteName, setSiteName] = useState(existing?.siteName || '');
  const [startDate, setStartDate] = useState(existing?.startDate || getTodayString());
  const [endDate, setEndDate] = useState(existing?.endDate || '');
  const [transportAllowance, setTransportAllowance] = useState(
    existing ? String(existing.transportAllowance || '') : ''
  );

  const handleSave = async () => {
    if (!siteName.trim()) return Alert.alert('Error', 'Please enter site name.');
    if (!startDate) return Alert.alert('Error', 'Please enter start date.');

    const siteObj = {
      siteId: existing?.siteId || generateId(),
      siteName: siteName.trim(),
      startDate,
      endDate: endDate || '',
      assignedStaff: existing?.assignedStaff || [],
      transportAllowance: parseFloat(transportAllowance) || 0,
    };

    if (isEdit) {
      await updateSite(siteObj);
    } else {
      await addSite(siteObj);
    }
    navigation.goBack();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>{isEdit ? 'Edit Site' : 'Create Site'}</Text>

      <Text style={styles.label}>Site Name *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Tower A"
        value={siteName}
        onChangeText={setSiteName}
      />

      <Text style={styles.label}>Start Date * (YYYY-MM-DD)</Text>
      <TextInput
        style={styles.input}
        placeholder="2026-03-11"
        value={startDate}
        onChangeText={setStartDate}
      />

      <Text style={styles.label}>End Date (YYYY-MM-DD)</Text>
      <TextInput
        style={styles.input}
        placeholder="Leave empty if ongoing"
        value={endDate}
        onChangeText={setEndDate}
      />

      <Text style={styles.label}>Transport Allowance (₹)</Text>
      <TextInput
        style={styles.input}
        placeholder="0"
        keyboardType="numeric"
        value={transportAllowance}
        onChangeText={setTransportAllowance}
      />

      <Text style={styles.hint}>Food, Material, and Extra costs are managed in Site Bill screen.</Text>

      {isEdit && (
        <TouchableOpacity
          style={styles.assignBtn}
          onPress={() => navigation.navigate('AssignStaff', { site: { ...existing, siteName: siteName.trim(), startDate, endDate, transportAllowance: parseFloat(transportAllowance) || 0 } })}
        >
          <Text style={styles.assignBtnText}>
            Assign Staff ({existing?.assignedStaff?.length || 0})
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveBtnText}>{isEdit ? 'Update Site' : 'Create Site'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa' },
  content: { padding: 20 },
  heading: { fontSize: 24, fontWeight: '700', color: '#222', marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 14 },
  hint: { fontSize: 12, color: '#999', marginTop: 12, fontStyle: 'italic' },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  assignBtn: {
    backgroundColor: '#e8f0fe',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  assignBtnText: { color: '#1a73e8', fontSize: 15, fontWeight: '600' },
  saveBtn: {
    backgroundColor: '#ff9800',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
