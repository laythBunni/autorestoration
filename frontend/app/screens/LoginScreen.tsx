import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export const LoginScreen = () => {
  const { login } = useAuth();

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="car-sport" size={80} color="#2563eb" />
        </View>
        
        <Text style={styles.title}>Jaguar E-Type</Text>
        <Text style={styles.subtitle}>Restoration Manager</Text>
        
        <Text style={styles.description}>
          Your AI-powered assistant for classic car restoration
        </Text>

        <TouchableOpacity style={styles.loginButton} onPress={login}>
          <Ionicons name="logo-google" size={24} color="#ffffff" />
          <Text style={styles.loginButtonText}>Continue with Google</Text>
        </TouchableOpacity>

        <Text style={styles.features}>✓ Track parts inventory with QR codes</Text>
        <Text style={styles.features}>✓ Log disassembly & assembly steps</Text>
        <Text style={styles.features}>✓ Photo documentation</Text>
        <Text style={styles.features}>✓ AI restoration guidance</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 20,
    color: '#9ca3af',
    marginBottom: 32,
  },
  description: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 48,
    paddingHorizontal: 32,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginBottom: 32,
    gap: 12,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  features: {
    fontSize: 14,
    color: '#9ca3af',
    marginVertical: 4,
  },
});
