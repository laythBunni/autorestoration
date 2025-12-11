import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { MainLayout } from '../components/layout/MainLayout';
import { Header } from '../components/layout/Header';
import { Card } from '../components/common/Card';
import { logsApi } from '../lib/api';
import { Log } from '../lib/types';
import { Ionicons } from '@expo/vector-icons';
import { formatDate } from '../lib/utils';

export default function LogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const data = await logsApi.getAll();
      setLogs(data);
    } catch (error) {
      console.error('Failed to load logs:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadLogs();
  };

  return (
    <MainLayout>
      <Header title="Activity Log" subtitle={`${logs.length} activities logged`} />
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />
        }
      >
        {loading ? (
          <View style={styles.loading}>
            <Text style={styles.loadingText}>Loading activity log...</Text>
          </View>
        ) : logs.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="list-outline" size={80} color="#4b5563" />
            <Text style={styles.emptyTitle}>No Activities Yet</Text>
            <Text style={styles.emptySubtext}>
              Activity logs will appear here as you work on your projects
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {logs.map((log, index) => (
              <View key={log.log_id} style={styles.logItem}>
                <View style={styles.logIcon}>
                  <Ionicons
                    name={
                      log.log_type === 'disassembly' ? 'remove-circle' : 'add-circle'
                    }
                    size={24}
                    color={log.log_type === 'disassembly' ? '#ef4444' : '#10b981'}
                  />
                  {index < logs.length - 1 && <View style={styles.logLine} />}
                </View>
                <Card style={styles.logCard}>
                  <View style={styles.logHeader}>
                    <View
                      style={[
                        styles.logTypeBadge,
                        {
                          backgroundColor:
                            log.log_type === 'disassembly' ? '#7f1d1d' : '#065f46',
                        },
                      ]}
                    >
                      <Text style={styles.logTypeText}>
                        {log.log_type.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.logDate}>{formatDate(log.timestamp)}</Text>
                  </View>
                  <Text style={styles.logAction}>{log.action}</Text>
                  <Text style={styles.logDetails}>{log.details}</Text>
                  {log.photos && log.photos.length > 0 && (
                    <View style={styles.photoIndicator}>
                      <Ionicons name="images" size={16} color="#9ca3af" />
                      <Text style={styles.photoCount}>
                        {log.photos.length} photo{log.photos.length !== 1 ? 's' : ''}
                      </Text>
                    </View>
                  )}
                </Card>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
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
  timeline: {
    padding: 16,
  },
  logItem: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  logIcon: {
    alignItems: 'center',
    marginRight: 16,
  },
  logLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#374151',
    marginTop: 8,
  },
  logCard: {
    flex: 1,
    padding: 16,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  logTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  logTypeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  logDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
  logAction: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 8,
  },
  logDetails: {
    fontSize: 14,
    color: '#d1d5db',
    lineHeight: 20,
  },
  photoIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  photoCount: {
    fontSize: 12,
    color: '#9ca3af',
  },
});
