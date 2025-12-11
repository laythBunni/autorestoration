// Core Types for the Restoration Manager

export interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
}

export interface Project {
  project_id: string;
  user_id: string;
  name: string;
  model: string;
  year: number;
  vin: string;
  purchase_price?: number;
  current_value?: number;
  manual_url?: string;
  manual_filename?: string;
  manual_content?: string;
  progress_percentage?: number;
  photos?: string[];
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  name: string;
  model: string;
  year: number;
  vin: string;
  purchase_price?: number;
  current_value?: number;
  photos?: string[];
}

export interface Part {
  part_id: string;
  project_id: string;
  user_id: string;
  name: string;
  oem_number?: string;
  condition: 'good' | 'renovate' | 'replace';
  status: 'removed' | 'stored' | 'renovated' | 'installed';
  location?: string;
  notes?: string;
  qr_code: string;
  photos?: string[];
  created_at: string;
  updated_at: string;
}

export interface PartCreate {
  project_id: string;
  name: string;
  oem_number?: string;
  condition?: 'good' | 'renovate' | 'replace';
  status?: 'removed' | 'stored' | 'renovated' | 'installed';
  location?: string;
  notes?: string;
  photos?: string[];
}

export interface Log {
  log_id: string;
  project_id: string;
  part_id?: string;
  user_id: string;
  log_type: 'disassembly' | 'assembly';
  action: string;
  details: string;
  photos?: string[];
  timestamp: string;
}

export interface ChatMessage {
  message_id: string;
  user_id: string;
  project_id?: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
