export type AssistantStatus = 'READY' | 'СЛУШАЮ...' | 'ВЫПОЛНЯЮ...';

export type MicLang = 'RU' | 'EN';

export type NavTab = 'console' | 'files' | 'tools' | 'setup';

export interface ProjectFile {
  name: string;
  language: string;
  description: string;
  sizeBytes: number;
  lines: number;
  content: string;
}

export interface ChatMessage {
  id: string;
  sender: 'Вы' | 'Панда';
  text: string;
  timestamp: string;
  source?: 'fast-path' | 'gemini' | 'safety' | 'error';
  toolTrace?: string[];
}

export interface ActionLogEntry {
  id: string;
  timestamp: string;
  message: string;
  kind: 'info' | 'tool' | 'blocked' | 'confirm' | 'error';
}

export interface VirtualFileEntry {
  path: string;
  isDir: boolean;
  content?: string;
}

export interface PendingConfirmation {
  callId: string;
  name: string;
  args: Record<string, string>;
  title: string;
  detail: string;
}

export interface ToolCallPayload {
  id: string;
  name: string;
  args: Record<string, string>;
}
