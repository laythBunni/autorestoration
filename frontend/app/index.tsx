import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from './context/AuthContext';
import { LoadingScreen } from './components/LoadingScreen';
import { LoginScreen } from './screens/LoginScreen';

export default function Index() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  // Redirect authenticated users to dashboard
  return <Redirect href="/dashboard" />;
}
