import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { projectsApi } from '../../lib/api';
import { Button } from '../common/Button';
import { Card } from '../common/Card';

interface ManualUploadCardProps {
  projectId: string;
  currentManual?: string;
  onSuccess: () => void;
}

export const ManualUploadCard: React.FC<ManualUploadCardProps> = ({
  projectId,
  currentManual,
  onSuccess,
}) => {
  const [uploading, setUploading] = useState(false);

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      setUploading(true);

      // Read file as base64
      const response = await fetch(file.uri);
      const blob = await response.blob();
      const reader = new FileReader();

      reader.onloadend = async () => {
        const base64data = reader.result as string;
        try {
          await projectsApi.uploadManual(projectId, file.name, base64data);
          Alert.alert('Success', 'Parts manual uploaded successfully!');
          onSuccess();
        } catch (error: any) {
          Alert.alert(
            'Error',
            error.response?.data?.detail || 'Failed to upload manual'
          );
        } finally {
          setUploading(false);
        }
      };

      reader.readAsDataURL(blob);
    } catch (error) {
      console.error('Error picking document:', error);
      Alert.alert('Error', 'Failed to pick document');
      setUploading(false);
    }
  };

  return (
    <Card title="Parts Manual" subtitle="Upload the official parts manual for AI-guided restoration">
      {currentManual ? (
        <View style={styles.uploaded}>
          <View style={styles.fileInfo}>
            <Ionicons name="document-text" size={24} color="#10b981" />
            <View style={styles.fileText}>
              <Text style={styles.fileName}>{currentManual}</Text>
              <Text style={styles.fileStatus}>Manual uploaded and ready</Text>
            </View>
          </View>
          <Button
            title="Replace Manual"
            onPress={handlePickDocument}
            variant="outline"
            size="small"
            loading={uploading}
          />
        </View>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="cloud-upload-outline" size={48} color="#6b7280" />
          <Text style={styles.emptyText}>No manual uploaded yet</Text>
          <Text style={styles.emptySubtext}>
            Upload the parts manual to enable AI-guided step-by-step restoration
          </Text>
          <Button
            title="Upload PDF Manual"
            onPress={handlePickDocument}
            loading={uploading}
            style={styles.uploadButton}
          />
        </View>
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  uploaded: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  fileText: {
    marginLeft: 12,
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#ffffff',
  },
  fileStatus: {
    fontSize: 12,
    color: '#10b981',
    marginTop: 2,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#d1d5db',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 8,
    textAlign: 'center',
    maxWidth: 400,
  },
  uploadButton: {
    marginTop: 24,
  },
});
