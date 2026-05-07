import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { showError } from '../utils/alert';
import { addSite, updateSite } from '../storage/realmStorage';
import { generateId, getTodayString } from '../utils/calculations';

function toMonthKey(dateValue) {
  const text = String(dateValue || '').trim();
  const m = text.match(/^(\d{4})-(\d{1,2})/);
  if (!m) return '';
  return `${m[1]}-${String(Number(m[2])).padStart(2, '0')}`;
}

function toDateStamp(dateValue) {
  const text = String(dateValue || '').trim();
  const m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
}

function hasSiteStarted(site) {
  const startStamp = toDateStamp(site?.startDate);
  const todayStamp = toDateStamp(getTodayString());
  if (startStamp == null || todayStamp == null) return false;
  return startStamp <= todayStamp;
}

export default function CreateSiteScreen({ route, navigation }) {
  const existing = route.params?.site;
  const isEdit = !!existing;

  const [siteName, setSiteName] = useState(existing?.siteName || '');
  const [startDate, setStartDate] = useState(existing?.startDate || getTodayString());
  const [endDate, setEndDate] = useState(existing?.endDate || '');
  const [transportAllowance, setTransportAllowance] = useState(
    existing ? String(existing.transportAllowance || '') : ''
  );
  const [siteKm, setSiteKm] = useState(
    existing ? String(existing.siteKm || '') : ''
  );
  const [siteDefaultTaRate, setSiteDefaultTaRate] = useState(
    existing ? String(existing.siteDefaultTaRate || '') : ''
  );
  const [quotationAmount, setQuotationAmount] = useState(
    existing ? String(existing.quotationAmount || '') : ''
  );

  const handleSave = async () => {
    if (!siteName.trim()) return showError('Error', 'Please enter site name.');
    if (!startDate) return showError('Error', 'Please enter start date.');

    const previousMonth = toMonthKey(existing?.startDate);
    const nextMonth = toMonthKey(startDate);
    const started = isEdit && hasSiteStarted(existing);

    if (started && previousMonth && nextMonth && previousMonth !== nextMonth) {
      return showError('Not Allowed', 'Started site month cannot be changed or reset.');
    }

    const monthChanged = isEdit && !existing?.isClosed && !started && previousMonth && nextMonth && previousMonth !== nextMonth;

    const siteObj = {
      siteId: existing?.siteId || generateId(),
      siteName: siteName.trim(),
      startDate,
      endDate: endDate || '',
      assignedStaff: existing?.assignedStaff || [],
      transportAllowance: parseFloat(transportAllowance) || 0,
      siteKm: parseFloat(siteKm) || 0,
      siteDefaultTaRate: parseFloat(siteDefaultTaRate) || 0,
      quotationAmount: parseFloat(quotationAmount) || 0,
      isFinished: monthChanged ? false : (existing?.isFinished || false),
      isClosed: existing?.isClosed || false,
      finishedDate: monthChanged ? '' : (existing?.finishedDate || ''),
    };

    if (isEdit) {
      await updateSite(siteObj);
    } else {
      await addSite(siteObj);
    }
    navigation.goBack();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'android' ? 80 : 0}
    >
      <ScrollView style={{ flex: 1, backgroundColor: '#f5f7fa' }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

        <Text style={styles.label}>Site KM for TA</Text>
        <TextInput
          style={styles.input}
          placeholder="Fixed KM distance for TA"
          keyboardType="decimal-pad"
          value={siteKm}
          onChangeText={setSiteKm}
        />

        <Text style={styles.label}>Default TA Rate (₹/km)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 3.5 — auto-fills on attendance"
          keyboardType="decimal-pad"
          value={siteDefaultTaRate}
          onChangeText={setSiteDefaultTaRate}
        />

        <Text style={styles.label}>Quotation Amount (₹)</Text>
        <TextInput
          style={styles.input}
          placeholder="Contract amount for this site"
          keyboardType="numeric"
          value={quotationAmount}
          onChangeText={setQuotationAmount}
        />

        <Text style={styles.hint}>Site Advance, Food, Material, and Extra costs are managed in Site Bill screen.</Text>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>{isEdit ? 'Update Site' : 'Create Site'}</Text>
        </TouchableOpacity>
        <View style={{ height: 20 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fa' },
  content: { padding: 20, paddingBottom: 40 },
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
  saveBtn: {
    backgroundColor: '#ff9800',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
