import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { Sidebar } from './Sidebar';

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { width } = useWindowDimensions();
  const showSidebar = width >= 768; // Show sidebar on tablet and desktop

  return (
    <View style={styles.container}>
      {showSidebar && <Sidebar />}
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#0c0c0c',
  },
  content: {
    flex: 1,
    overflow: 'hidden',
  },
});
