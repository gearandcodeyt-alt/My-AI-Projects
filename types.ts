
export enum Role {
  USER = 'user',
  AGENT = 'agent'
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: Date;
  thinking?: string;
  image?: string; // For scanned image previews
}

export interface DocumentData {
  name: string;
  base64: string;
  size: number;
  mimeType: string;
  isPreviewable?: boolean;
}
