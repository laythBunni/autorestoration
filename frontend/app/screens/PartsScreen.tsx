import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { BarCodeScanner } from 'expo-barcode-scanner';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Part {
  part_id: string;
  name: string;
  qr_code: string;
  status: string;
  oem_number?: string;
  location?: string;
}

export const PartsScreen = () => {
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  useEffect(() => {
    loadParts();
    requestCameraPermission();
  }, []);

  const requestCameraPermission = async () => {
    const { status } = await BarCodeScanner.requestPermissionsAsync();
    setHasPermission(status === 'granted');
  };

  const loadParts = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/parts`, {
        withCredentials: true,
      });
      setParts(response.data);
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

  const handleScanPress = () => {
    if (hasPermission === null) {
      Alert.alert('Permission required', 'Requesting camera permission...');
      requestCameraPermission();
    } else if (hasPermission === false) {
      Alert.alert('No camera access', 'Please enable camera access in settings');
    } else {
      setScanning(true);
    }
  };

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    setScanning(false);
    
    try {
      const response = await axios.get(`${BACKEND_URL}/api/parts/qr/${data}`, {
        withCredentials: true,
      });
      
      const part = response.data;
      Alert.alert(
        part.name,
        `Status: ${part.status}\nQR: ${part.qr_code}${part.oem_number ? `\nOEM: ${part.oem_number}` : ''}${part.location ? `\nLocation: ${part.location}` : ''}`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Not found', 'This QR code is not in your inventory');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return '#10b981';
      case 'used':
        return '#f59e0b';
      case 'refurbished':
        return '#3b82f6';
      default:
        return '#6b7280';
    }
  };

  const renderPartItem = ({ item }: { item: Part }) => (
    <View style={styles.partCard}>
      <View style={styles.partIconContainer}>
        <Ionicons name="construct" size={28} color="#2563eb" />
      </View>
      <View style={styles.partInfo}>
        <Text style={styles.partTitle}>{item.name}</Text>
        <Text style={styles.partDetail}>QR: {item.qr_code}</Text>
        {item.oem_number && (
          <Text style={styles.partDetail}>OEM: {item.oem_number}</Text>
        )}
        {item.location && (
          <Text style={styles.partDetail}>Location: {item.location}</Text>
        )}
      </View>
      <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
        <Text style={styles.statusText}>{item.status}</Text>
      </View>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="construct-outline" size={64} color="#4b5563" />
      <Text style={styles.emptyText}>No parts yet</Text>
      <Text style={styles.emptySubtext}>Add parts through the chat assistant!</Text>
    </View>
  );

  if (scanning) {
    return (
      <View style={styles.container}>
        <BarCodeScanner
          onBarCodeScanned={handleBarCodeScanned}
          style={StyleSheet.absoluteFillObject}
        />
        <TouchableOpacity
          style={styles.cancelScanButton}
          onPress={() => setScanning(false)}
        >
          <Ionicons name="close" size={32} color="#ffffff" />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Parts Inventory</Text>
          <Text style={styles.headerSubtitle}>{parts.length} parts tracked</Text>
        </View>
        <TouchableOpacity style={styles.scanButton} onPress={handleScanPress}>
          <Ionicons name="qr-code-outline" size={24} color="#ffffff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={parts}
        renderItem={renderPartItem}
        keyExtractor={item => item.part_id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#2563eb"
          />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
    backgroundColor: '#111111',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#9ca3af',
  },
  scanButton: {
    width: 48,
    height: 48,
    backgroundColor: '#2563eb',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  partCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  partIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#1e3a8a',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  partInfo: {
    flex: 1,
  },
  partTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  partDetail: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
    textTransform: 'capitalize',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  cancelScanButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    backgroundColor: '#ef4444',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
