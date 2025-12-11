import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Car {
  car_id: string;
  model: string;
  year: number;
  vin: string;
  purchase_price?: number;
  current_value?: number;
}

export const CarsScreen = () => {
  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadCars();
  }, []);

  const loadCars = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/cars`, {
        withCredentials: true,
      });
      setCars(response.data);
    } catch (error) {
      console.error('Failed to load cars:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadCars();
  };

  const renderCarItem = ({ item }: { item: Car }) => (
    <TouchableOpacity style={styles.carCard}>
      <View style={styles.carIconContainer}>
        <Ionicons name="car-sport" size={40} color="#2563eb" />
      </View>
      <View style={styles.carInfo}>
        <Text style={styles.carTitle}>
          {item.year} {item.model}
        </Text>
        <Text style={styles.carDetail}>VIN: {item.vin}</Text>
        {item.purchase_price ? (
          <Text style={styles.carDetail}>Purchase: ${item.purchase_price.toLocaleString()}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={24} color="#6b7280" />
    </TouchableOpacity>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="car-sport-outline" size={64} color="#4b5563" />
      <Text style={styles.emptyText}>No cars yet</Text>
      <Text style={styles.emptySubtext}>Chat with the assistant to add your first car!</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Cars</Text>
        <Text style={styles.headerSubtitle}>{cars.length} restoration projects</Text>
      </View>

      <FlatList
        data={cars}
        renderItem={renderCarItem}
        keyExtractor={item => item.car_id}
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
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  carCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  carIconContainer: {
    width: 64,
    height: 64,
    backgroundColor: '#1e3a8a',
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  carInfo: {
    flex: 1,
  },
  carTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  carDetail: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 2,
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
});
