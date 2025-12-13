import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import axios from 'axios';
import { router } from 'expo-router';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  loginWithEmail: (userData: any) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check if user is already logged in
  useEffect(() => {
    checkAuth();
    
    // For web, check URL hash for session_id immediately
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const hash = window.location.hash;
      const sessionId = hash.includes('#session_id=') 
        ? hash.split('#session_id=')[1].split('&')[0] 
        : null;
      
      if (sessionId) {
        console.log('Found session_id in URL hash:', sessionId);
        exchangeSessionId(sessionId).then(() => {
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname);
        });
        return;
      }
    }
    
    // Handle deep links (cold start) for mobile
    if (Platform.OS !== 'web') {
      Linking.getInitialURL().then((url) => {
        if (url) {
          handleRedirect(url);
        }
      });

      // Handle deep links (hot start) for mobile
      const subscription = Linking.addEventListener('url', ({ url }) => {
        handleRedirect(url);
      });

      return () => subscription.remove();
    }
  }, []);

  const handleRedirect = async (url: string) => {
    try {
      const parsed = Linking.parse(url);
      const sessionId = parsed.queryParams?.session_id as string || 
                       (url.includes('#session_id=') ? url.split('#session_id=')[1].split('&')[0] : null);
      
      if (sessionId) {
        console.log('Got session_id from redirect:', sessionId);
        await exchangeSessionId(sessionId);
      }
    } catch (error) {
      console.error('Error handling redirect:', error);
    }
  };

  const exchangeSessionId = async (sessionId: string) => {
    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/auth/session`,
        {},
        {
          headers: { 'X-Session-ID': sessionId },
          withCredentials: true
        }
      );
      
      console.log('Session exchange successful:', response.data);
      await AsyncStorage.setItem('user', JSON.stringify(response.data));
      setUser(response.data);
    } catch (error) {
      console.error('Session exchange failed:', error);
    }
  };

  const checkAuth = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error('Error checking auth:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async () => {
    try {
      const redirectUrl = Platform.OS === 'web'
        ? window.location.origin + '/'
        : Linking.createURL('/');
      
      const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
      
      console.log('Redirecting to auth with redirect URL:', redirectUrl);
      
      if (Platform.OS === 'web') {
        window.location.href = authUrl;
      } else {
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
        
        if (result.type === 'success' && result.url) {
          await handleRedirect(result.url);
        }
      }
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const loginWithEmail = async (userData: any) => {
    try {
      // Store user data and set state
      await AsyncStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
    } catch (error) {
      console.error('Error storing user data:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await axios.post(`${BACKEND_URL}/api/auth/logout`, {}, { withCredentials: true });
      await AsyncStorage.removeItem('user');
      setUser(null);
      
      // Navigate to login page
      router.replace('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithEmail, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
