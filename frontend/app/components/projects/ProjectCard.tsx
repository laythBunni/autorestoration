// Project-specific components
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Project } from '../../lib/types';
import { formatCurrency, formatDate } from '../../lib/utils';
import { useRouter } from 'expo-router';

interface ProjectCardProps {
  project: Project;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  const router = useRouter();

  const handlePress = () => {
    router.push(`/projects/${project.project_id}`);
  };

  return (
    <TouchableOpacity style={styles.card} onPress={handlePress}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons name="car-sport" size={32} color="#2563eb" />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>{project.name}</Text>
          <Text style={styles.subtitle}>
            {project.year} {project.model}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={24} color="#6b7280" />
      </View>

      <View style={styles.details}>
        <View style={styles.detailRow}>
          <Ionicons name="barcode-outline" size={16} color="#9ca3af" />
          <Text style={styles.detailText}>VIN: {project.vin}</Text>
        </View>
        {project.purchase_price && project.purchase_price > 0 ? (
          <View style={styles.detailRow}>
            <Ionicons name="cash-outline" size={16} color="#9ca3af" />
            <Text style={styles.detailText}>
              Purchase: {formatCurrency(project.purchase_price)}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>Progress</Text>
          <Text style={styles.progressValue}>
            {project.progress_percentage || 0}%
          </Text>
        </View>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${project.progress_percentage || 0}%` },
            ]}
          />
        </View>
        {project.manual_filename && (
          <View style={styles.badge}>
            <Ionicons name="document-text" size={12} color="#10b981" />
            <Text style={styles.badgeText}>Manual Uploaded</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1f2937',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 56,
    height: 56,
    backgroundColor: '#1e3a8a',
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 4,
  },
  details: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#d1d5db',
    marginLeft: 8,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 16,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#374151',
    borderRadius: 2,
    marginBottom: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#065f46',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    color: '#10b981',
    marginLeft: 4,
    fontWeight: '500',
  },
});
