import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { formatCurrency } from '../utils/calculations';

export default function StaffCard({ staff, onEdit, onDelete }) {
  return (
    <View style={styles.card}>
      <View style={styles.info}>
        <Text style={styles.name}>{staff.name}</Text>
        <Text style={styles.detail}>📞 {staff.phone}</Text>
        <Text style={styles.detail}>💰 {formatCurrency(staff.dailySalary)} / day</Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.editBtn} onPress={() => onEdit(staff)}>
          <Text style={styles.btnText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.deleteBtn} onPress={() => onDelete(staff.id)}>
          <Text style={styles.btnTextDel}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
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
  detail: { fontSize: 13, color: '#666', marginTop: 2 },
  actions: { alignItems: 'flex-end', gap: 8 },
  editBtn: {
    backgroundColor: '#1a73e8',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 6,
  },
  deleteBtn: {
    backgroundColor: '#fce4ec',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 6,
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  btnTextDel: { color: '#c62828', fontWeight: '600', fontSize: 13 },
});
