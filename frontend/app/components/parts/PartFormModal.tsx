import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { PartCreate } from '../../lib/types';
import { partsApi } from '../../lib/api';
import { convertImageToBase64 } from '../../lib/utils';

interface PartFormModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  onSuccess: () => void;
}

export const PartFormModal: React.FC<PartFormModalProps> = ({
  visible,
  onClose,
  projectId,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<PartCreate>({
    project_id: projectId,
    name: '',
    oem_number: '',
    condition: 'good',
    status: 'removed',
    location: '',
    notes: '',
    photos: [],
  });
  const [loading, setLoading] = useState(false);

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        const base64 = await convertImageToBase64(result.assets[0].uri);
        setFormData({
          ...formData,
          photos: [...(formData.photos || []), base64],
        });
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Error', 'Part name is required');
      return;
    }

    setLoading(true);
    try {
      await partsApi.create(formData);
      Alert.alert('Success', 'Part logged successfully with QR code generated!');
      setFormData({
        project_id: projectId,
        name: '',
        oem_number: '',
        condition: 'good',
        status: 'removed',
        location: '',
        notes: '',
        photos: [],
      });
      onSuccess();
      onClose();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to log part');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} onClose={onClose} title="Log New Part" size="large">
      <ScrollView style={styles.form}>
        <Input
          label="Part Name *"
          value={formData.name}
          onChangeText={(text) => setFormData({ ...formData, name: text })}
          placeholder="e.g., Front Brake Caliper"
        />

        <Input
          label="OEM Number"
          value={formData.oem_number}
          onChangeText={(text) => setFormData({ ...formData, oem_number: text })}
          placeholder="e.g., C.12345"
        />

        {/* Condition Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Condition *</Text>
          <View style={styles.optionsRow}>
            {(['good', 'renovate', 'replace'] as const).map((cond) => (
              <TouchableOpacity
                key={cond}
                style={[
                  styles.option,
                  formData.condition === cond && styles.optionSelected,
                ]}
                onPress={() => setFormData({ ...formData, condition: cond })}
              >
                <Ionicons
                  name={
                    cond === 'good'
                      ? 'checkmark-circle'
                      : cond === 'renovate'
                      ? 'build'
                      : 'close-circle'
                  }
                  size={20}
                  color={
                    formData.condition === cond
                      ? '#ffffff'
                      : cond === 'good'
                      ? '#10b981'
                      : cond === 'renovate'
                      ? '#f59e0b'
                      : '#ef4444'
                  }
                />
                <Text
                  style={[
                    styles.optionText,
                    formData.condition === cond && styles.optionTextSelected,
                  ]}
                >
                  {cond.charAt(0).toUpperCase() + cond.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Status Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Status *</Text>
          <View style={styles.optionsRow}>
            {(['removed', 'stored', 'renovated', 'installed'] as const).map((stat) => (
              <TouchableOpacity
                key={stat}
                style={[
                  styles.option,
                  formData.status === stat && styles.optionSelected,
                ]}
                onPress={() => setFormData({ ...formData, status: stat })}
              >
                <Text
                  style={[
                    styles.optionText,
                    formData.status === stat && styles.optionTextSelected,
                  ]}
                >
                  {stat.charAt(0).toUpperCase() + stat.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <Input
          label="Storage Location"
          value={formData.location}
          onChangeText={(text) => setFormData({ ...formData, location: text })}
          placeholder="e.g., Shelf A3, Box 12"
        />

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Notes</Text>
          <Input
            value={formData.notes}
            onChangeText={(text) => setFormData({ ...formData, notes: text })}
            placeholder="Detailed observations about the part condition..."
            multiline
            numberOfLines={4}
            style={styles.textArea}
          />
        </View>

        {/* Photo Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Photos ({formData.photos?.length || 0})</Text>
          <Button
            title="Add Photo"
            onPress={handlePickImage}
            variant="outline"
            size="small"
          />
        </View>

        <View style={styles.actions}>
          <Button title="Cancel" onPress={onClose} variant="outline" style={styles.button} />
          <Button
            title="Log Part & Generate QR"
            onPress={handleSubmit}
            loading={loading}
            style={styles.button}
          />
        </View>
      </ScrollView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  form: {
    flex: 1,
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#d1d5db',
    marginBottom: 8,
  },
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  optionSelected: {
    backgroundColor: '#1e3a8a',
    borderColor: '#2563eb',
  },
  optionText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  optionTextSelected: {
    color: '#ffffff',
    fontWeight: '500',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 24,
    gap: 12,
  },
  button: {
    minWidth: 140,
  },
});
