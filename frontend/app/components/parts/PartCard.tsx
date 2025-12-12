import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Part } from '../../lib/types';
import { getConditionColor, getStatusColor } from '../../lib/utils';

interface PartCardProps {
  part: Part;
  onPress?: () => void;
  onLongPress?: () => void;
  onEdit?: () => void;
}

export const PartCard: React.FC<PartCardProps> = ({ part, onPress, onLongPress, onEdit }) => {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} onLongPress={onLongPress} disabled={!onPress && !onLongPress}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons name="construct" size={24} color="#2563eb" />
        </View>
        <View style={styles.content}>
          <Text style={styles.name}>{part.name}</Text>
          {part.oem_number && (
            <Text style={styles.oem}>OEM: {part.oem_number}</Text>
          )}
        </View>
        {onEdit && (
          <TouchableOpacity onPress={onEdit} style={styles.editButton}>
            <Ionicons name="create-outline" size={20} color="#6b7280" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.badges}>
        <View
          style={[
            styles.badge,
            { backgroundColor: getConditionColor(part.condition) + '20' },
          ]}
        >
          <View
            style={[
              styles.badgeDot,
              { backgroundColor: getConditionColor(part.condition) },
            ]}
          />
          <Text
            style={[
              styles.badgeText,
              { color: getConditionColor(part.condition) },
            ]}
          >
            {part.condition.toUpperCase()}
          </Text>
        </View>

        <View
          style={[
            styles.badge,
            { backgroundColor: getStatusColor(part.status) + '20' },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              { color: getStatusColor(part.status) },
            ]}
          >
            {part.status.toUpperCase()}
          </Text>
        </View>
      </View>

      {part.location && (
        <View style={styles.detail}>
          <Ionicons name="location" size={14} color="#9ca3af" />
          <Text style={styles.detailText}>{part.location}</Text>
        </View>
      )}

      {part.notes && (
        <Text style={styles.notes} numberOfLines={2}>
          {part.notes}
        </Text>
      )}

      <View style={styles.footer}>
        <View style={styles.qrInfo}>
          <Ionicons name="qr-code" size={16} color="#6b7280" />
          <Text style={styles.qrText}>{part.qr_code}</Text>
        </View>
        {part.photos && part.photos.length > 0 && (
          <View style={styles.photoCount}>
            <Ionicons name="images" size={14} color="#6b7280" />
            <Text style={styles.photoText}>{part.photos.length}</Text>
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
    padding: 16,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    backgroundColor: '#1e3a8a',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  oem: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  badges: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 12,
    color: '#d1d5db',
  },
  notes: {
    fontSize: 13,
    color: '#9ca3af',
    lineHeight: 18,
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 12,
  },
  qrInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qrText: {
    fontSize: 12,
    color: '#6b7280',
    fontFamily: 'monospace',
  },
  photoCount: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  photoText: {
    fontSize: 12,
    color: '#6b7280',
  },
  editButton: {
    padding: 8,
  },
});
