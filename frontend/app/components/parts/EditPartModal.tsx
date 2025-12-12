import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { Part } from '../../lib/types';
import { partsApi } from '../../lib/api';
import { convertImageToBase64 } from '../../lib/utils';

interface EditPartModalProps {
  visible: boolean;
  onClose: () => void;
  part: Part;
  onSuccess: () => void;
}

export const EditPartModal: React.FC<EditPartModalProps> = ({
  visible,
  onClose,
  part,
  onSuccess,
}) => {
  const [formData, setFormData] = useState({
    name: part.name,
    oem_number: part.oem_number || '',
    condition: part.condition,
    status: part.status,
    location: part.location || '',
    notes: part.notes || '',
    photos: part.photos || [],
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
          photos: [...formData.photos, base64],
        });
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleRemovePhoto = (index: number) => {
    const newPhotos = [...formData.photos];
    newPhotos.splice(index, 1);
    setFormData({ ...formData, photos: newPhotos });
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Error', 'Part name is required');
      return;
    }

    setLoading(true);
    try {
      await partsApi.update(part.part_id, formData);
      Alert.alert('Success', 'Part updated successfully!');
      onSuccess();
      onClose();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update part');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Part',
      `Are you sure you want to delete "${part.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await partsApi.delete(part.part_id);
              Alert.alert('Success', 'Part deleted');
              onSuccess();
              onClose();
            } catch (error: any) {
              Alert.alert('Error', 'Failed to delete part');
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} onClose={onClose} title="Edit Part" size="large">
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
                  formData.condition === cond ? styles.optionSelected : null,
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
                    formData.condition === cond ? styles.optionTextSelected : null,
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
                  formData.status === stat ? styles.optionSelected : null,
                ]}
                onPress={() => setFormData({ ...formData, status: stat })}
              >
                <Text
                  style={[
                    styles.optionText,
                    formData.status === stat ? styles.optionTextSelected : null,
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
            placeholder="Detailed observations..."
            multiline
            numberOfLines={4}
            style={styles.textArea}
          />
        </View>

        {/* Photos Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Photos ({formData.photos.length})</Text>
          {formData.photos.length > 0 && (
            <ScrollView horizontal style={styles.photosScroll}>
              {formData.photos.map((photo, index) => (
                <View key={index} style={styles.photoContainer}>
                  <Image source={{ uri: photo }} style={styles.photoThumb} />
                  <TouchableOpacity
                    style={styles.removePhotoButton}
                    onPress={() => handleRemovePhoto(index)}
                  >
                    <Ionicons name="close-circle" size={24} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
          <Button
            title="Add Photo"
            onPress={handlePickImage}
            variant="outline"
            size="small"
            style={styles.addPhotoButton}
          />
        </View>

        <View style={styles.actions}>
          <Button
            title="Delete Part"
            onPress={handleDelete}
            variant="danger"
            style={styles.button}
          />
          <View style={styles.rightActions}>
            <Button title="Cancel" onPress={onClose} variant="outline" style={styles.button} />
            <Button
              title="Save Changes"
              onPress={handleSubmit}
              loading={loading}
              style={styles.button}
            />
          </View>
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
    marginRight: 8,
    marginBottom: 8,
  },
  optionSelected: {
    backgroundColor: '#1e3a8a',
    borderColor: '#2563eb',
  },
  optionText: {
    fontSize: 14,
    color: '#9ca3af',
    marginLeft: 6,
  },
  optionTextSelected: {
    color: '#ffffff',
    fontWeight: '500',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  photosScroll: {
    marginBottom: 12,
  },
  photoContainer: {
    position: 'relative',
    marginRight: 12,
  },
  photoThumb: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  removePhotoButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  addPhotoButton: {
    alignSelf: 'flex-start',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  rightActions: {
    flexDirection: 'row',
  },
  button: {
    minWidth: 120,
    marginLeft: 12,
  },
});
