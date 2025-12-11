import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { Part } from '../../lib/types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

interface QRCodeLabelProps {
  part: Part;
  visible: boolean;
  onClose: () => void;
}

export const QRCodeLabel: React.FC<QRCodeLabelProps> = ({ part, visible, onClose }) => {
  const handlePrint = () => {
    if (Platform.OS === 'web') {
      window.print();
    } else {
      Alert.alert('Print', 'Use your device share menu to print or save as PDF');
    }
  };

  return (
    <Modal visible={visible} onClose={onClose} title="QR Code Label" size="small">
      <View style={styles.container}>
        <View style={styles.label}>
          {/* Header */}
          <View style={styles.labelHeader}>
            <Text style={styles.labelTitle}>PART LABEL</Text>
            <Ionicons name="car-sport" size={20} color="#2563eb" />
          </View>

          {/* QR Code */}
          <View style={styles.qrContainer}>
            <QRCode value={part.qr_code} size={150} backgroundColor="white" />
          </View>

          {/* Part Info */}
          <View style={styles.labelInfo}>
            <Text style={styles.partName}>{part.name}</Text>
            {part.oem_number && (
              <Text style={styles.partOem}>OEM: {part.oem_number}</Text>
            )}
            <Text style={styles.partQr}>{part.qr_code}</Text>
          </View>

          {/* Condition Badge */}
          <View style={styles.labelFooter}>
            <View
              style={[
                styles.conditionBadge,
                {
                  backgroundColor:
                    part.condition === 'good'
                      ? '#10b981'
                      : part.condition === 'renovate'
                      ? '#f59e0b'
                      : '#ef4444',
                },
              ]}
            >
              <Text style={styles.conditionText}>
                {part.condition.toUpperCase()}
              </Text>
            </View>
            {part.location && (
              <Text style={styles.location}>📍 {part.location}</Text>
            )}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <Button title="Print Label" onPress={handlePrint} size="small" />
          <Button title="Close" onPress={onClose} variant="outline" size="small" />
        </View>

        <Text style={styles.hint}>
          💡 Print this label and attach it to the stored part for easy identification
        </Text>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  label: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
    width: 300,
    alignItems: 'center',
    marginBottom: 20,
  },
  labelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#2563eb',
  },
  labelTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1f2937',
    letterSpacing: 1,
  },
  qrContainer: {
    padding: 16,
    backgroundColor: '#ffffff',
    marginBottom: 16,
  },
  labelInfo: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  partName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 4,
  },
  partOem: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 8,
  },
  partQr: {
    fontSize: 11,
    color: '#9ca3af',
    fontFamily: 'monospace',
  },
  labelFooter: {
    width: '100%',
    alignItems: 'center',
  },
  conditionBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 8,
  },
  conditionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  location: {
    fontSize: 12,
    color: '#6b7280',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  hint: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
