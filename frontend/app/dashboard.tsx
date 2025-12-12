import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MainLayout } from './components/layout/MainLayout';
import { Header } from './components/layout/Header';
import { Card } from './components/common/Card';
import { Button } from './components/common/Button';
import { projectsApi, partsApi } from './lib/api';
import { Project, Part } from './lib/types';
import { formatCurrency } from './lib/utils';

export default function Dashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [projectsData, partsData] = await Promise.all([
        projectsApi.getAll(),
        partsApi.getAll(),
      ]);
      setProjects(projectsData);
      setParts(partsData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalProgress = projects.length > 0
    ? projects.reduce((sum, p) => sum + (p.progress_percentage || 0), 0) / projects.length
    : 0;

  const partsStats = {
    total: parts.length,
    removed: parts.filter(p => p.status === 'removed').length,
    stored: parts.filter(p => p.status === 'stored').length,
    renovated: parts.filter(p => p.status === 'renovated').length,
    installed: parts.filter(p => p.status === 'installed').length,
  };

  const conditionStats = {
    good: parts.filter(p => p.condition === 'good').length,
    renovate: parts.filter(p => p.condition === 'renovate').length,
    replace: parts.filter(p => p.condition === 'replace').length,
  };

  if (loading) {
    return (
      <MainLayout>
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      </MainLayout>
    );
  }

  if (projects.length === 0) {
    return (
      <MainLayout>
        <Header title="Dashboard" subtitle="Welcome to E-Type Restoration Manager" />
        <ScrollView style={styles.container}>
          <View style={styles.emptyState}>
            <Ionicons name="car-sport-outline" size={80} color="#4b5563" />
            <Text style={styles.emptyTitle}>No Projects Yet</Text>
            <Text style={styles.emptySubtitle}>
              Start your restoration journey by creating your first project
            </Text>
            <Button
              title="Create Your First Project"
              onPress={() => router.push('/projects')}
              style={styles.createButton}
            />
          </View>
        </ScrollView>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Header
        title="Dashboard"
        subtitle={`${projects.length} active project${projects.length !== 1 ? 's' : ''}`}
        rightElement={
          <Button
            title="New Project"
            onPress={() => router.push('/projects')}
            size="small"
          />
        }
      />
      <ScrollView style={styles.container}>
        {/* Overview Stats */}
        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <View style={styles.statContent}>
              <Ionicons name="car-sport" size={32} color="#2563eb" />
              <View style={styles.statText}>
                <Text style={styles.statValue}>{projects.length}</Text>
                <Text style={styles.statLabel}>Projects</Text>
              </View>
            </View>
          </Card>

          <Card style={styles.statCard}>
            <View style={styles.statContent}>
              <Ionicons name="construct" size={32} color="#8b5cf6" />
              <View style={styles.statText}>
                <Text style={styles.statValue}>{parts.length}</Text>
                <Text style={styles.statLabel}>Parts Tracked</Text>
              </View>
            </View>
          </Card>

          <Card style={styles.statCard}>
            <View style={styles.statContent}>
              <Ionicons name="checkmark-circle" size={32} color="#10b981" />
              <View style={styles.statText}>
                <Text style={styles.statValue}>{Math.round(totalProgress)}%</Text>
                <Text style={styles.statLabel}>Avg Progress</Text>
              </View>
            </View>
          </Card>

          <Card style={styles.statCard}>
            <View style={styles.statContent}>
              <Ionicons name="document-text" size={32} color="#f59e0b" />
              <View style={styles.statText}>
                <Text style={styles.statValue}>
                  {projects.filter(p => p.manual_filename).length}
                </Text>
                <Text style={styles.statLabel}>Manuals</Text>
              </View>
            </View>
          </Card>
        </View>

        {/* Parts Status Overview */}
        <Card title="Parts Status Overview" style={styles.section}>
          <View style={styles.statusGrid}>
            <View style={styles.statusItem}>
              <View style={[styles.statusBar, { backgroundColor: '#8b5cf6' }]}>
                <View
                  style={[
                    styles.statusFill,
                    {
                      width: `${(partsStats.removed / partsStats.total) * 100 || 0}%`,
                      backgroundColor: '#8b5cf6',
                    },
                  ]}
                />
              </View>
              <View style={styles.statusLabel}>
                <Text style={styles.statusText}>Removed</Text>
                <Text style={styles.statusCount}>{partsStats.removed}</Text>
              </View>
            </View>

            <View style={styles.statusItem}>
              <View style={[styles.statusBar, { backgroundColor: '#3b82f6' }]}>
                <View
                  style={[
                    styles.statusFill,
                    {
                      width: `${(partsStats.stored / partsStats.total) * 100 || 0}%`,
                      backgroundColor: '#3b82f6',
                    },
                  ]}
                />
              </View>
              <View style={styles.statusLabel}>
                <Text style={styles.statusText}>Stored</Text>
                <Text style={styles.statusCount}>{partsStats.stored}</Text>
              </View>
            </View>

            <View style={styles.statusItem}>
              <View style={[styles.statusBar, { backgroundColor: '#10b981' }]}>
                <View
                  style={[
                    styles.statusFill,
                    {
                      width: `${(partsStats.renovated / partsStats.total) * 100 || 0}%`,
                      backgroundColor: '#10b981',
                    },
                  ]}
                />
              </View>
              <View style={styles.statusLabel}>
                <Text style={styles.statusText}>Renovated</Text>
                <Text style={styles.statusCount}>{partsStats.renovated}</Text>
              </View>
            </View>

            <View style={styles.statusItem}>
              <View style={[styles.statusBar, { backgroundColor: '#059669' }]}>
                <View
                  style={[
                    styles.statusFill,
                    {
                      width: `${(partsStats.installed / partsStats.total) * 100 || 0}%`,
                      backgroundColor: '#059669',
                    },
                  ]}
                />
              </View>
              <View style={styles.statusLabel}>
                <Text style={styles.statusText}>Installed</Text>
                <Text style={styles.statusCount}>{partsStats.installed}</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Condition Overview */}
        <Card title="Parts Condition" style={styles.section}>
          <View style={styles.conditionGrid}>
            <TouchableOpacity style={styles.conditionCard}>
              <View style={[styles.conditionIcon, { backgroundColor: '#065f46' }]}>
                <Ionicons name="checkmark-circle" size={28} color="#10b981" />
              </View>
              <Text style={styles.conditionValue}>{conditionStats.good}</Text>
              <Text style={styles.conditionLabel}>Good Condition</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.conditionCard}>
              <View style={[styles.conditionIcon, { backgroundColor: '#78350f' }]}>
                <Ionicons name="build" size={28} color="#f59e0b" />
              </View>
              <Text style={styles.conditionValue}>{conditionStats.renovate}</Text>
              <Text style={styles.conditionLabel}>Need Renovation</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.conditionCard}>
              <View style={[styles.conditionIcon, { backgroundColor: '#7f1d1d' }]}>
                <Ionicons name="close-circle" size={28} color="#ef4444" />
              </View>
              <Text style={styles.conditionValue}>{conditionStats.replace}</Text>
              <Text style={styles.conditionLabel}>Need Replacement</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Active Projects */}
        <Card title="Active Projects" style={styles.section}>
          {projects.slice(0, 3).map((project) => (
            <TouchableOpacity
              key={project.project_id}
              style={styles.projectItem}
              onPress={() => router.push(`/projects/${project.project_id}`)}
            >
              <View style={styles.projectHeader}>
                <View style={styles.projectInfo}>
                  <Text style={styles.projectName}>{project.name}</Text>
                  <Text style={styles.projectDetails}>
                    {project.year} {project.model}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#6b7280" />
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${project.progress_percentage || 0}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {project.progress_percentage || 0}% Complete
              </Text>
            </TouchableOpacity>
          ))}
          {projects.length > 3 && (
            <Button
              title="View All Projects"
              onPress={() => router.push('/projects')}
              variant="outline"
              size="small"
              style={styles.viewAllButton}
            />
          )}
        </Card>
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
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#9ca3af',
  },
  emptyState: {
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
  emptySubtitle: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 12,
    textAlign: 'center',
  },
  createButton: {
    marginTop: 32,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
  },
  statCard: {
    flex: 1,
    minWidth: 200,
    padding: 20,
    marginRight: 16,
    marginBottom: 16,
  },
  statContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    flex: 1,
    marginLeft: 16,
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  statLabel: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 4,
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  statusGrid: {
    marginBottom: 16,
  },
  statusItem: {
    marginBottom: 16,
  },
  statusBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    opacity: 0.3,
  },
  statusFill: {
    height: '100%',
    opacity: 1,
  },
  statusLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#d1d5db',
  },
  statusCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  conditionGrid: {
    flexDirection: 'row',
  },
  conditionCard: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#111827',
    borderRadius: 8,
    marginRight: 12,
  },
  conditionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  conditionValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  conditionLabel: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
  },
  projectItem: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  projectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  projectInfo: {
    flex: 1,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  projectDetails: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 4,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#374151',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
  },
  progressText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  viewAllButton: {
    marginTop: 12,
  },
});
