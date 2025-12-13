// API Client for Restoration Manager
import axios from 'axios';
import { Project, ProjectCreate, Part, PartCreate, Log, ChatMessage } from './types';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: BACKEND_URL,
  withCredentials: true,
});

// Projects API
export const projectsApi = {
  getAll: async (): Promise<Project[]> => {
    const response = await api.get('/api/projects');
    return response.data;
  },

  getById: async (projectId: string): Promise<Project> => {
    const response = await api.get(`/api/projects/${projectId}`);
    return response.data;
  },

  create: async (data: ProjectCreate): Promise<Project> => {
    const response = await api.post('/api/projects', data);
    return response.data;
  },

  uploadManual: async (projectId: string, filename: string, content: string) => {
    const response = await api.post(`/api/projects/${projectId}/manual`, {
      project_id: projectId,
      filename,
      content,
    });
    return response.data;
  },
};

// Parts API
export const partsApi = {
  getAll: async (projectId?: string): Promise<Part[]> => {
    const response = await api.get('/api/parts', {
      params: projectId ? { project_id: projectId } : {},
    });
    return response.data;
  },

  create: async (data: PartCreate): Promise<Part> => {
    const response = await api.post('/api/parts', data);
    return response.data;
  },

  update: async (partId: string, updates: Partial<Part>): Promise<Part> => {
    const response = await api.put(`/api/parts/${partId}`, updates);
    return response.data;
  },

  delete: async (partId: string): Promise<void> => {
    await api.delete(`/api/parts/${partId}`);
  },

  getByQR: async (qrCode: string): Promise<Part> => {
    const response = await api.get(`/api/parts/qr/${qrCode}`);
    return response.data;
  },
};

// Logs API
export const logsApi = {
  getAll: async (projectId?: string): Promise<Log[]> => {
    const response = await api.get('/api/logs', {
      params: projectId ? { project_id: projectId } : {},
    });
    return response.data;
  },

  create: async (data: any): Promise<Log> => {
    const response = await api.post('/api/logs', data);
    return response.data;
  },
};

// Chat API
export const chatApi = {
  getHistory: async (projectId?: string): Promise<ChatMessage[]> => {
    const response = await api.get('/api/chat/history', {
      params: projectId ? { project_id: projectId } : {},
    });
    return response.data;
  },

  sendMessage: async (message: string, projectId?: string) => {
    const response = await api.post('/api/chat', {
      message,
      project_id: projectId,
    });
    return response.data;
  },
};

// Auth API
export const authApi = {
  register: async (email: string, password: string, name: string) => {
    const response = await api.post('/api/auth/register', {
      email,
      password,
      name,
    });
    return response.data;
  },

  login: async (email: string, password: string) => {
    const response = await api.post('/api/auth/login', {
      email,
      password,
    });
    return response.data;
  },

  requestPasswordReset: async (email: string) => {
    const response = await api.post('/api/auth/request-password-reset', {
      email,
    });
    return response.data;
  },

  resetPassword: async (token: string, new_password: string) => {
    const response = await api.post('/api/auth/reset-password', {
      token,
      new_password,
    });
    return response.data;
  },

  verifyEmail: async (token: string) => {
    const response = await api.get('/api/auth/verify-email', {
      params: { token },
    });
    return response.data;
  },
};

export default api;
