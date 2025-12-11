import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { MainLayout } from '../components/layout/MainLayout';
import { Header } from '../components/layout/Header';
import { Button } from '../components/common/Button';
import { PartCard } from '../components/parts/PartCard';
import { QRCodeLabel } from '../components/parts/QRCodeLabel';
import { partsApi } from '../lib/api';
import { Part } from '../lib/types';
import { Ionicons } from '@expo/vector-icons';

export default function PartsPage() {
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterCondition, setFilterCondition] = useState<string | null>(null);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [showQRLabel, setShowQRLabel] = useState(false);

  useEffect(() => {
    loadParts();
  }, []);

  const loadParts = async () => {
    try {
      const data = await partsApi.getAll();
      setParts(data);
    } catch (error) {
      console.error('Failed to load parts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadParts();
  };

  const filteredParts = parts.filter((part) => {
    if (filterStatus && part.status !== filterStatus) return false;
    if (filterCondition && part.condition !== filterCondition) return false;
    return true;
  });

  const handlePartClick = (part: Part) => {
    setSelectedPart(part);
    setShowQRLabel(true);
  };

  return (
    <MainLayout>
      <Header
        title="Parts Inventory"
        subtitle={`${filteredParts.length} of ${parts.length} parts`}
      />
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />
        }
      >
        {/* Filters */}
        <View style={styles.filters}>
          <Text style={styles.filterLabel}>Status:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
            <TouchableOpacity
              style={[
                styles.filterChip,
                filterStatus === null && styles.filterChipActive,
              ]}
              onPress={() => setFilterStatus(null)}
            >
              <Text style={[styles.filterText, filterStatus === null && styles.filterTextActive]}>
                All
              </Text>
            </TouchableOpacity>
            {['removed', 'stored', 'renovated', 'installed'].map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.filterChip,
                  filterStatus === status && styles.filterChipActive,
                ]}
                onPress={() => setFilterStatus(status)}
              >
                <Text
                  style={[
                    styles.filterText,
                    filterStatus === status && styles.filterTextActive,
                  ]}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.filters}>
          <Text style={styles.filterLabel}>Condition:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
            <TouchableOpacity
              style={[
                styles.filterChip,
                filterCondition === null && styles.filterChipActive,
              ]}
              onPress={() => setFilterCondition(null)}
            >
              <Text
                style={[
                  styles.filterText,
                  filterCondition === null && styles.filterTextActive,
                ]}
              >
                All
              </Text>
            </TouchableOpacity>
            {['good', 'renovate', 'replace'].map((condition) => (
              <TouchableOpacity
                key={condition}
                style={[
                  styles.filterChip,
                  filterCondition === condition && styles.filterChipActive,
                ]}
                onPress={() => setFilterCondition(condition)}
              >
                <Text
                  style={[
                    styles.filterText,
                    filterCondition === condition && styles.filterTextActive,
                  ]}
                >
                  {condition.charAt(0).toUpperCase() + condition.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Parts List */}
        <View style={styles.partsList}>
          {loading ? (
            <View style={styles.loading}>
              <Text style={styles.loadingText}>Loading parts...</Text>
            </View>
          ) : filteredParts.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="construct-outline" size={80} color="#4b5563" />
              <Text style={styles.emptyTitle}>No Parts Found</Text>
              <Text style={styles.emptySubtext}>
                {parts.length === 0
                  ? 'Start logging parts in your projects'
                  : 'Try adjusting your filters'}
              </Text>
            </View>
          ) : (
            filteredParts.map((part) => (
              <PartCard key={part.part_id} part={part} onPress={() => handlePartClick(part)} />
            ))
          )}
        </View>
      </ScrollView>

      {selectedPart && (
        <QRCodeLabel
          visible={showQRLabel}
          onClose={() => {
            setShowQRLabel(false);
            setSelectedPart(null);
          }}
          part={selectedPart}
        />
      )}
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  filters: {
    padding: 16,
    paddingBottom: 8,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#d1d5db',
    marginBottom: 12,
  },
  filterScroll: {
    flexDirection: 'row',
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1f2937',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#374151',
  },
  filterChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  filterText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  filterTextActive: {
    color: '#ffffff',
    fontWeight: '500',
  },
  partsList: {
    padding: 16,
  },
  loading: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#9ca3af',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 24,
  },
  emptySubtext: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 12,
    textAlign: 'center',
  },
});
