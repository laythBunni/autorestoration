import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MainLayout } from '../components/layout';
import { Header } from '../components/layout';
import { Card } from '../components/common';
import { Button } from '../components/common';
import { ManualUploadCard } from '../components/projects';
import { PartFormModal } from '../components/parts';
import { PartCard } from '../components/parts';
import { ProjectChatPanel } from '../components/chat';
import { EditPartModal } from '../components/parts';
import { QRCodeLabel } from '../components/parts';
import { projectsApi, partsApi } from '../lib/api';
import { Project, Part } from '../lib/types';
import { formatCurrency, formatDate } from '../lib/utils';

export default function ProjectDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [project, setProject] = useState<Project | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPartForm, setShowPartForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [showQRLabel, setShowQRLabel] = useState(false);

  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  const loadData = async () => {
    try {
      const [projectData, partsData] = await Promise.all([
        projectsApi.getById(id as string),
        partsApi.getAll(id as string),
      ]);
      setProject(projectData);
      setParts(partsData);
    } catch (error) {
      console.error('Failed to load project data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePartSuccess = () => {
    loadData();
  };

  const handlePartClick = (part: Part) => {
    setSelectedPart(part);
    setShowQRLabel(true);
  };

  const handlePartLongPress = (part: Part) => {
    setSelectedPart(part);
    setShowEditForm(true);
  };

  if (loading || !project) {
    return (
      <MainLayout>
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Loading project...</Text>
        </View>
      </MainLayout>
    );
  }

  const isWideScreen = width >= 1280;

  return (
    <MainLayout>
      <Header
        title={project.name}
        subtitle={`${project.year} ${project.model}`}
        rightElement={
          <View style={styles.headerActions}>
            <Button
              title="Log Part"
              onPress={() => setShowPartForm(true)}
              size="small"
            />
          </View>
        }
      />

      <View style={[styles.container, isWideScreen && styles.containerWide]}>
        {/* Left Panel - Project Details & Parts */}
        <ScrollView style={[styles.leftPanel, isWideScreen && styles.leftPanelWide]}>
          {/* Project Info Card */}
          <Card title="Project Information" style={styles.section}>
            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Ionicons name="calendar-outline" size={20} color="#9ca3af" />
                <View style={styles.infoText}>
                  <Text style={styles.infoLabel}>Year</Text>
                  <Text style={styles.infoValue}>{project.year}</Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <Ionicons name="barcode-outline" size={20} color="#9ca3af" />
                <View style={styles.infoText}>
                  <Text style={styles.infoLabel}>VIN</Text>
                  <Text style={styles.infoValue}>{project.vin}</Text>
                </View>
              </View>

              {project.purchase_price && project.purchase_price > 0 ? (
                <View style={styles.infoItem}>
                  <Ionicons name="cash-outline" size={20} color="#9ca3af" />
                  <View style={styles.infoText}>
                    <Text style={styles.infoLabel}>Purchase Price</Text>
                    <Text style={styles.infoValue}>
                      {formatCurrency(project.purchase_price)}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Restoration Progress</Text>
                <Text style={styles.progressValue}>
                  {project.progress_percentage || 0}%
                </Text>
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${project.progress_percentage || 0}%` },
                  ]}
                />
              </View>
            </View>
          </Card>

          {/* Manual Upload */}
          <ManualUploadCard
            projectId={project.project_id}
            currentManual={project.manual_filename}
            onSuccess={loadData}
          />

          {/* Parts List */}
          <Card
            title="Parts Inventory"
            subtitle={`${parts.length} parts tracked`}
            style={styles.section}
          >
            {parts.length === 0 ? (
              <View style={styles.emptyParts}>
                <Ionicons name="construct-outline" size={48} color="#6b7280" />
                <Text style={styles.emptyPartsText}>No parts logged yet</Text>
                <Button
                  title="Log First Part"
                  onPress={() => setShowPartForm(true)}
                  size="small"
                  style={styles.logButton}
                />
              </View>
            ) : (
              <View style={styles.partsList}>
                {parts.map((part) => (
                  <PartCard
                    key={part.part_id}
                    part={part}
                    onPress={() => handlePartClick(part)}
                    onEdit={() => handlePartLongPress(part)}
                  />
                ))}
              </View>
            )}
          </Card>
        </ScrollView>

        {/* Right Panel - AI Chat */}
        {isWideScreen ? (
          <View style={[styles.chatPanel, styles.chatPanelWide]}>
            <View style={styles.chatHeader}>
              <View style={styles.chatHeaderContent}>
                <Ionicons name="chatbubble-ellipses" size={24} color="#2563eb" />
                <Text style={styles.chatTitle}>Restoration Assistant</Text>
              </View>
              <Text style={styles.chatSubtitle}>
                AI-guided restoration with manual knowledge
              </Text>
            </View>
            <ProjectChatPanel projectId={project.project_id} />
          </View>
        ) : null}
      </View>

      <PartFormModal
        visible={showPartForm}
        onClose={() => setShowPartForm(false)}
        projectId={project.project_id}
        onSuccess={handlePartSuccess}
      />

      {selectedPart && (
        <>
          <EditPartModal
            visible={showEditForm}
            onClose={() => {
              setShowEditForm(false);
              setSelectedPart(null);
            }}
            part={selectedPart}
            onSuccess={handlePartSuccess}
          />
          
          <QRCodeLabel
            visible={showQRLabel}
            onClose={() => {
              setShowQRLabel(false);
              setSelectedPart(null);
            }}
            part={selectedPart}
          />
        </>
      )}
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: '#0c0c0c',
  },
  containerWide: {
    flexDirection: 'row',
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
  headerActions: {
    flexDirection: 'row',
  },
  leftPanel: {
    flex: 1,
  },
  leftPanelWide: {
    flex: 0.5,
  },
  section: {
    margin: 16,
  },
  infoGrid: {
    marginBottom: 20,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#9ca3af',
  },
  infoValue: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '500',
    marginTop: 2,
  },
  progressSection: {
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#374151',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressLabel: {
    fontSize: 14,
    color: '#d1d5db',
    fontWeight: '500',
  },
  progressValue: {
    fontSize: 18,
    color: '#2563eb',
    fontWeight: '600',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#374151',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
  },
  emptyParts: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyPartsText: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 16,
    marginBottom: 20,
  },
  logButton: {
    marginTop: 8,
  },
  partsList: {
  },
  chatPanel: {
    backgroundColor: '#111111',
    borderLeftWidth: 1,
    borderLeftColor: '#1f2937',
  },
  chatPanelWide: {
    flex: 0.5,
    minWidth: 400,
    maxWidth: 600,
  },
  chatHeader: {
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
    backgroundColor: '#111111',
  },
  chatHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  chatTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginLeft: 12,
  },
  chatSubtitle: {
    fontSize: 14,
    color: '#9ca3af',
  },
});
