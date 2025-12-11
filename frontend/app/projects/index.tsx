import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { MainLayout } from '../components/layout/MainLayout';
import { Header } from '../components/layout/Header';
import { Button } from '../components/common/Button';
import { ProjectCard } from '../components/projects/ProjectCard';
import { CreateProjectModal } from '../components/projects/CreateProjectModal';
import { projectsApi } from '../lib/api';
import { Project } from '../lib/types';
import { Ionicons } from '@expo/vector-icons';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await projectsApi.getAll();
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadProjects();
  };

  const handleCreateSuccess = () => {
    loadProjects();
  };

  return (
    <MainLayout>
      <Header
        title="Restoration Projects"
        subtitle={`${projects.length} project${projects.length !== 1 ? 's' : ''}`}
        rightElement={
          <Button
            title="New Project"
            onPress={() => setShowCreateModal(true)}
            size="small"
          />
        }
      />
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />
        }
      >
        {loading ? (
          <View style={styles.loading}>
            <Text style={styles.loadingText}>Loading projects...</Text>
          </View>
        ) : projects.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="car-sport-outline" size={80} color="#4b5563" />
            <Text style={styles.emptyTitle}>No Projects Yet</Text>
            <Text style={styles.emptySubtext}>
              Create your first restoration project to get started
            </Text>
            <Button
              title="Create Project"
              onPress={() => setShowCreateModal(true)}
              style={styles.createButton}
            />
          </View>
        ) : (
          <View style={styles.grid}>
            {projects.map((project) => (
              <ProjectCard key={project.project_id} project={project} />
            ))}
          </View>
        )}
      </ScrollView>

      <CreateProjectModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={handleCreateSuccess}
      />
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
  createButton: {
    marginTop: 32,
  },
  grid: {
    padding: 16,
  },
});
