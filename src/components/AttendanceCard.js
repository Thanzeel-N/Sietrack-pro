import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet } from 'react-native';

const STATUS_OPTIONS = ['Present', 'Half Day', 'Absent'];
const TA_RATES = [3, 3.5, 4];

export default function AttendanceCard({ staff, record, onUpdate }) {
  const [status, setStatus] = useState(record?.status || 'Absent');
  const [otEnabled, setOtEnabled] = useState(!!(record?.otHours));
  const [otHours, setOtHours] = useState(String(record?.otHours || ''));
  const [taKm, setTaKm] = useState(String(record?.taKm || ''));
  const [taRate, setTaRate] = useState(record?.taRate || 3);

  const emitChange = (overrides = {}) => {
    const data = {
      staffId: staff.id,
      status,
      otHours: otEnabled ? parseFloat(otHours) || 0 : 0,
      taKm: parseFloat(taKm) || 0,
      taRate,
      ...overrides,
    };
    onUpdate(data);
  };

  const handleStatusChange = (s) => {
    setStatus(s);
    emitChange({ status: s });
  };

  return (
    <View style={styles.card}>
      <Text style={styles.name}>{staff.name}</Text>
      <Text style={styles.salary}>₹{staff.dailySalary}/day</Text>

      {/* Status Row */}
      <View style={styles.statusRow}>
        {STATUS_OPTIONS.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.statusBtn, status === s && styles[`status${s.replace(' ', '')}`]]}
            onPress={() => handleStatusChange(s)}
          >
            <Text style={[styles.statusText, status === s && styles.statusTextActive]}>
              {s}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* OT Section */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.otToggle, otEnabled && styles.otToggleActive]}
          onPress={() => {
            const next = !otEnabled;
            setOtEnabled(next);
            if (!next) {
              setOtHours('');
              emitChange({ otHours: 0 });
            }
          }}
        >
          <Text style={[styles.otToggleText, otEnabled && { color: '#fff' }]}>OT</Text>
        </TouchableOpacity>
        {otEnabled && (
          <TextInput
            style={styles.input}
            placeholder="OT Hours"
            keyboardType="numeric"
            value={otHours}
            onChangeText={(v) => {
              setOtHours(v);
              emitChange({ otHours: parseFloat(v) || 0 });
            }}
          />
        )}
      </View>

      {/* TA Section */}
      <View style={styles.section}>
        <Text style={styles.label}>TA:</Text>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="KM"
          keyboardType="numeric"
          value={taKm}
          onChangeText={(v) => {
            setTaKm(v);
            emitChange({ taKm: parseFloat(v) || 0 });
          }}
        />
        <View style={styles.rateRow}>
          {TA_RATES.map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.rateBtn, taRate === r && styles.rateBtnActive]}
              onPress={() => {
                setTaRate(r);
                emitChange({ taRate: r });
              }}
            >
              <Text style={[styles.rateText, taRate === r && { color: '#fff' }]}>₹{r}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  name: { fontSize: 17, fontWeight: '700', color: '#222' },
  salary: { fontSize: 13, color: '#888', marginBottom: 10 },
  statusRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statusBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
  },
  statusPresent: { backgroundColor: '#4caf50' },
  statusHalfDay: { backgroundColor: '#ff9800' },
  statusAbsent: { backgroundColor: '#f44336' },
  statusText: { fontSize: 13, fontWeight: '600', color: '#555' },
  statusTextActive: { color: '#fff' },
  section: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
  otToggle: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#e0e0e0',
  },
  otToggleActive: { backgroundColor: '#1a73e8' },
  otToggleText: { fontWeight: '600', fontSize: 13, color: '#555' },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 14,
    minWidth: 80,
  },
  label: { fontSize: 14, fontWeight: '600', color: '#555' },
  rateRow: { flexDirection: 'row', gap: 6 },
  rateBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#e0e0e0',
  },
  rateBtnActive: { backgroundColor: '#1a73e8' },
  rateText: { fontSize: 13, fontWeight: '600', color: '#555' },
});
