import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image } from 'react-native';
import { Link, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  name: string;
  path: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const navItems: NavItem[] = [
  { name: 'Dashboard', path: '/dashboard', icon: 'grid-outline' },
  { name: 'Projects', path: '/projects', icon: 'car-sport-outline' },
  { name: 'Parts Inventory', path: '/parts', icon: 'construct-outline' },
  { name: 'Activity Log', path: '/logs', icon: 'list-outline' },
];

export const Sidebar = () => {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <View style={styles.container}>
      {/* Logo/Branding */}
      <View style={styles.header}>
        <Ionicons name="car-sport" size={32} color="#2563eb" />
        <Text style={styles.title}>Classic Car</Text>
        <Text style={styles.subtitle}>Restoration</Text>
      </View>

      {/* Navigation */}
      <ScrollView style={styles.nav} contentContainerStyle={styles.navContent}>
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          return (
            <Link key={item.path} href={item.path} asChild>
              <TouchableOpacity style={isActive ? styles.navItemActive : styles.navItem}>
                <Ionicons
                  name={item.icon}
                  size={20}
                  color={isActive ? '#2563eb' : '#9ca3af'}
                  style={styles.navIcon}
                />
                <Text style={isActive ? styles.navTextActive : styles.navText}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            </Link>
          );
        })}
      </ScrollView>

      {/* User Profile */}
      <View style={styles.footer}>
        <View style={styles.userInfo}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={20} color="#ffffff" />
            </View>
          )}
          <View style={styles.userText}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name || 'User'}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user?.email || ''}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={24} color="#ef4444" />
        </TouchableOpacity>
      </View>
      
      {/* Logout Button (More Visible) */}
      <TouchableOpacity onPress={logout} style={styles.logoutButtonFull}>
        <Ionicons name="log-out-outline" size={20} color="#ef4444" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 280,
    backgroundColor: '#111111',
    borderRightWidth: 1,
    borderRightColor: '#1f2937',
    flexDirection: 'column',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  header: {
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  nav: {
    flex: 1,
  },
  navContent: {
    padding: 16,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: 'transparent',
  },
  navItemActive: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#1e3a8a',
  },
  navIcon: {
    marginRight: 12,
  },
  navText: {
    fontSize: 14,
    color: '#9ca3af',
    fontWeight: '500',
  },
  navTextActive: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1f2937',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userText: {
    marginLeft: 12,
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  userEmail: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  logoutButton: {
    padding: 8,
  },
  logoutButtonFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: '#1f2937',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  logoutText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
