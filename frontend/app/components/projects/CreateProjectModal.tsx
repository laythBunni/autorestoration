import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { ProjectCreate } from '../../lib/types';
import { projectsApi } from '../../lib/api';

interface CreateProjectModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<ProjectCreate>({
    name: '',
    model: '',
    year: new Date().getFullYear(),
    vin: '',
    purchase_price: 0,
    current_value: 0,
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof ProjectCreate, string>>>({});

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof ProjectCreate, string>> = {};

    if (!formData.name.trim()) newErrors.name = 'Project name is required';
    if (!formData.model.trim()) newErrors.model = 'Model is required';
    if (!formData.vin.trim()) newErrors.vin = 'VIN is required';
    if (formData.year < 1900 || formData.year > new Date().getFullYear() + 1) {
      newErrors.year = 'Invalid year';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      await projectsApi.create(formData);
      Alert.alert('Success', 'Project created successfully!');
      setFormData({
        name: '',
        model: '',
        year: new Date().getFullYear(),
        vin: '',
        purchase_price: 0,
        current_value: 0,
      });
      onSuccess();
      onClose();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} onClose={onClose} title="Create New Project" size="medium">
      <View style={styles.form}>
        <Input
          label="Project Name"
          value={formData.name}
          onChangeText={(text) => setFormData({ ...formData, name: text })}
          placeholder="e.g., My 1961 E-Type Restoration"
          error={errors.name}
        />

        <Input
          label="Model"
          value={formData.model}
          onChangeText={(text) => setFormData({ ...formData, model: text })}
          placeholder="e.g., Jaguar E-Type"
          error={errors.model}
        />

        <Input
          label="Year"
          value={formData.year.toString()}
          onChangeText={(text) => setFormData({ ...formData, year: parseInt(text) || 0 })}
          placeholder="1961"
          keyboardType="numeric"
          error={errors.year}
        />

        <Input
          label="VIN Number"
          value={formData.vin}
          onChangeText={(text) => setFormData({ ...formData, vin: text })}
          placeholder="Enter 17-character VIN"
          error={errors.vin}
        />

        <Input
          label="Purchase Price (Optional)"
          value={formData.purchase_price?.toString() || ''}
          onChangeText={(text) =>
            setFormData({ ...formData, purchase_price: parseFloat(text) || 0 })
          }
          placeholder="25000"
          keyboardType="numeric"
        />

        <Input
          label="Current Value (Optional)"
          value={formData.current_value?.toString() || ''}
          onChangeText={(text) =>
            setFormData({ ...formData, current_value: parseFloat(text) || 0 })
          }
          placeholder="35000"
          keyboardType="numeric"
        />

        <View style={styles.actions}>
          <Button title="Cancel" onPress={onClose} variant="outline" style={styles.button} />
          <Button
            title="Create Project"
            onPress={handleSubmit}
            loading={loading}
            style={styles.button}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  form: {
    width: '100%',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
    gap: 12,
  },
  button: {
    minWidth: 120,
  },
});
