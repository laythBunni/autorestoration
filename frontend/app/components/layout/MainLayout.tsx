import React from 'react';
import { View, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { Sidebar } from './Sidebar';

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { width } = useWindowDimensions();
  
  // Only show sidebar on web platform for iPad/Desktop
  const showSidebar = Platform.OS === 'web' && width >= 768;

  return (
    <View style={styles.container}>
      {showSidebar && <Sidebar />}
      <View style={[styles.content, showSidebar ? styles.contentWithSidebar : null]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
    flexDirection: 'row',
    position: 'relative',
  },
  content: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  contentWithSidebar: {
    marginLeft: 280,
  },
});
