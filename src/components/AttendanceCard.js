import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet } from 'react-native';

const STATUS_OPTIONS = ['Present', 'Half Day', 'Absent'];

export default function AttendanceCard({ staff, record, onUpdate, sites, defaultSiteName, defaultTaRate }) {
  const [status, setStatus] = useState(record?.status || null);
  const [otEnabled, setOtEnabled] = useState(!!(record?.otHours));
  const [otHours, setOtHours] = useState(record?.otHours != null ? String(record.otHours) : '');
  const [taKm, setTaKm] = useState(record?.taKm != null ? String(record.taKm) : '');
  const [taRate, setTaRate] = useState(
    record ? (record.taRate != null ? String(record.taRate) : '') : (defaultTaRate ? String(defaultTaRate) : '')
  );
  const [advance, setAdvance] = useState(record?.advance != null ? String(record.advance) : '');
  const [advanceEnabled, setAdvanceEnabled] = useState(!!(record?.advance));
  const [sitePurchaseEnabled, setSitePurchaseEnabled] = useState(!!(record?.sitePurchaseAmount));
  const [sitePurchaseAmount, setSitePurchaseAmount] = useState(record?.sitePurchaseAmount != null ? String(record.sitePurchaseAmount) : '');
  const [sitePurchaseNote, setSitePurchaseNote] = useState(record?.sitePurchaseNote || '');
  const [siteName, setSiteName] = useState(
    record ? (record.siteName || '') : (defaultSiteName || '')
  );
  const [showSitePicker, setShowSitePicker] = useState(false);

  useEffect(() => {
    setStatus(record?.status || null);
    setOtEnabled(!!(record?.otHours));
    setOtHours(record?.otHours != null ? String(record.otHours) : '');
    setTaKm(record?.taKm != null ? String(record.taKm) : '');
    setTaRate(record ? (record.taRate != null ? String(record.taRate) : '') : (defaultTaRate ? String(defaultTaRate) : ''));
    setAdvanceEnabled(!!(record?.advance));
    setAdvance(record?.advance != null ? String(record.advance) : '');
    setSitePurchaseEnabled(!!(record?.sitePurchaseAmount));
    setSitePurchaseAmount(record?.sitePurchaseAmount != null ? String(record.sitePurchaseAmount) : '');
    setSitePurchaseNote(record?.sitePurchaseNote || '');
    setSiteName(record ? (record.siteName || '') : (defaultSiteName || ''));
  }, [record, defaultSiteName, defaultTaRate]);

  const emitChange = (overrides = {}) => {
    const data = {
      staffId: staff.id,
      status,
      otHours: otEnabled ? parseFloat(otHours) || 0 : 0,
      taKm: parseFloat(taKm) || 0,
      taRate: parseFloat(taRate) || 0,
      advance: advanceEnabled ? parseFloat(advance) || 0 : 0,
      sitePurchaseAmount: sitePurchaseEnabled ? parseFloat(sitePurchaseAmount) || 0 : 0,
      sitePurchaseNote: sitePurchaseEnabled ? sitePurchaseNote : '',
      siteName,
      ...overrides,
    };
    onUpdate(data);
  };

  const getSiteKm = (name) => {
    if (!name || !sites) return 0;
    const site = sites.find(s => s.siteName === name);
    return site?.siteKm ? parseFloat(site.siteKm) : 0;
  };

  const getSiteDefaultTaRate = (name) => {
    if (!name || !sites) return 0;
    const site = sites.find(s => s.siteName === name);
    return site?.siteDefaultTaRate ? parseFloat(site.siteDefaultTaRate) : 0;
  };

  const attemptAutoFillTA = (currentStatus, currentSiteName, overrides, isSiteChange = false) => {
    const skm = getSiteKm(currentSiteName);
    const existingTaKm = parseFloat(taKm) || 0;
    const srate = getSiteDefaultTaRate(currentSiteName);
    const existingTaRate = parseFloat(taRate) || 0;

    if ((currentStatus === 'Present' || currentStatus === 'Half Day') && skm > 0) {
      if (isSiteChange || existingTaKm === 0) {
        setTaKm(String(skm));
        overrides = { ...overrides, taKm: skm };
      }
    }
    if ((currentStatus === 'Present' || currentStatus === 'Half Day') && srate > 0) {
      if (isSiteChange || existingTaRate === 0) {
        setTaRate(String(srate));
        overrides = { ...overrides, taRate: srate };
      }
    }
    return overrides;
  };

  const handleStatusChange = (s) => {
    const newStatus = status === s ? null : s;
    setStatus(newStatus);
    const overrides = attemptAutoFillTA(newStatus, siteName, { status: newStatus }, false);
    emitChange(overrides);
  };

  const handleSiteSelect = (name) => {
    setSiteName(name);
    setShowSitePicker(false);
    if (!name) {
      // Site removed — clear TA fields too
      setTaKm('');
      setTaRate('');
      emitChange({ siteName: '', taKm: 0, taRate: 0 });
      return;
    }
    // Pass true for isSiteChange to force overwrite both TA KM and TA Rate
    const overrides = attemptAutoFillTA(status, name, { siteName: name }, true);
    emitChange(overrides);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeaderRow}>
        <View>
          <Text style={styles.name}>{staff.name}</Text>
          <Text style={styles.salary}>₹{staff.dailySalary}/day</Text>
        </View>
        {siteName ? (
          <TouchableOpacity style={styles.siteBadge} onPress={() => setShowSitePicker(!showSitePicker)}>
            <Text style={styles.siteBadgeText}>🏗️ {siteName}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.sitePickBtn} onPress={() => setShowSitePicker(!showSitePicker)}>
            <Text style={styles.sitePickBtnText}>+ Site</Text>
          </TouchableOpacity>
        )}
      </View>

      {showSitePicker && (
        <View style={styles.sitePickerContainer}>
          {(sites || []).map((s) => (
            <TouchableOpacity
              key={s.siteId}
              style={[styles.siteOption, siteName === s.siteName && styles.siteOptionActive]}
              onPress={() => handleSiteSelect(s.siteName)}
            >
              <Text style={[styles.siteOptionText, siteName === s.siteName && { color: '#fff' }]}>
                {s.siteName}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.siteOption}
            onPress={() => handleSiteSelect('')}
          >
            <Text style={styles.siteOptionText}>✕ Clear</Text>
          </TouchableOpacity>
        </View>
      )}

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
            keyboardType="decimal-pad"
            value={otHours}
            onChangeText={setOtHours}
            onBlur={() => emitChange({ otHours: parseFloat(otHours) || 0 })}
          />
        )}
      </View>

      {/* TA Section */}
      <View style={styles.section}>
        <Text style={styles.label}>TA:</Text>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="KM"
          keyboardType="decimal-pad"
          value={taKm}
          onChangeText={setTaKm}
          onBlur={() => emitChange({ taKm: parseFloat(taKm) || 0 })}
        />
        <Text style={styles.label}>Rate:</Text>
        <TextInput
          style={[styles.input, { width: 70 }]}
          placeholder="₹/km"
          keyboardType="decimal-pad"
          value={taRate}
          onChangeText={setTaRate}
          onBlur={() => emitChange({ taRate: parseFloat(taRate) || 0 })}
        />
      </View>

      {/* Advance Section */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.otToggle, advanceEnabled && styles.advanceToggleActive]}
          onPress={() => {
            const next = !advanceEnabled;
            setAdvanceEnabled(next);
            if (!next) {
              setAdvance('');
              emitChange({ advance: 0 });
            }
          }}
        >
          <Text style={[styles.otToggleText, advanceEnabled && { color: '#fff' }]}>Advance</Text>
        </TouchableOpacity>
        {advanceEnabled && (
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Advance Amount"
            keyboardType="decimal-pad"
            value={advance}
            onChangeText={setAdvance}
            onBlur={() => emitChange({ advance: parseFloat(advance) || 0 })}
          />
        )}
      </View>

      {/* Site Purchase Section */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.otToggle, sitePurchaseEnabled && styles.purchaseToggleActive]}
          onPress={() => {
            const next = !sitePurchaseEnabled;
            setSitePurchaseEnabled(next);
            if (!next) {
              setSitePurchaseAmount('');
              setSitePurchaseNote('');
              emitChange({ sitePurchaseAmount: 0, sitePurchaseNote: '' });
            }
          }}
        >
          <Text style={[styles.otToggleText, sitePurchaseEnabled && { color: '#fff' }]}>Purchase</Text>
        </TouchableOpacity>
        {sitePurchaseEnabled && (
          <TextInput
            style={[styles.input, { width: 100 }]}
            placeholder="Amount"
            keyboardType="decimal-pad"
            value={sitePurchaseAmount}
            onChangeText={setSitePurchaseAmount}
            onBlur={() => emitChange({ sitePurchaseAmount: parseFloat(sitePurchaseAmount) || 0 })}
          />
        )}
      </View>
      {sitePurchaseEnabled && (
        <View style={[styles.section, { marginTop: 4 }]}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="What was purchased? (e.g. cement, tools)"
            value={sitePurchaseNote}
            onChangeText={(v) => {
              setSitePurchaseNote(v);
              emitChange({ sitePurchaseNote: v });
            }}
          />
        </View>
      )}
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
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  name: { fontSize: 17, fontWeight: '700', color: '#222' },
  salary: { fontSize: 13, color: '#888', marginTop: 2 },
  siteBadge: {
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  siteBadgeText: { fontSize: 12, fontWeight: '600', color: '#2e7d32' },
  sitePickBtn: {
    backgroundColor: '#e8f0fe',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  sitePickBtnText: { fontSize: 12, fontWeight: '600', color: '#1a73e8' },
  sitePickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
    padding: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  siteOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#e0e0e0',
  },
  siteOptionActive: { backgroundColor: '#1a73e8' },
  siteOptionText: { fontSize: 12, fontWeight: '600', color: '#555' },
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
  advanceToggleActive: { backgroundColor: '#e65100' },
  purchaseToggleActive: { backgroundColor: '#6a1b9a' },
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
});
