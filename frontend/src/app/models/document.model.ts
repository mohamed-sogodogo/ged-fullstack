export interface Document {
  id: string;
  name: string;
  fileName: string;
  type: string;
  mimeType: string;
  size: number;
  uploadDate: Date;
  lastModified: Date;
  category: string;
  uploadedBy: string;
  tags: string[];
  description?: string;
  url?: string;
  thumbnailUrl?: string;
}
