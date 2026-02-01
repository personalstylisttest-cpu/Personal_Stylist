// OpenAI File API Service for handling large clothing datasets

import { GPT_CONFIG } from '@/config/gptConfig';
import { ClothingItem } from '@/types';
import { clothingService } from './database';

const FILE_CACHE_KEY = 'openai_file_id';
const FILE_CACHE_EXPIRY_KEY = 'openai_file_expiry';

export interface FileUploadResult {
  fileId: string;
  expiresAt: Date;
  success: boolean;
  error?: string;
}

export class OpenAIFileService {
  private static async getCachedFileId(): Promise<string | null> {
    try {
      // ...removed AsyncStorage caching...
      
      if (fileId && expiry) {
        const expiryDate = new Date(expiry);
        if (expiryDate > new Date()) {
          return fileId;
        }
      }
      
      // Clear expired cache
      // ...removed AsyncStorage cache removal...
      return null;
    } catch (error) {
      console.error('Error getting cached file ID:', error);
      return null;
    }
  }

  private static async cacheFileId(fileId: string, expiresAt: Date): Promise<void> {
    try {
      // ...removed AsyncStorage cache set...
    } catch (error) {
      console.error('Error caching file ID:', error);
    }
  }

  private static async uploadFileToOpenAI(items: ClothingItem[]): Promise<FileUploadResult> {
    try {
      const jsonData = JSON.stringify(items, null, 2);
      const blob = new Blob([jsonData], { type: 'application/json' });
      
      const formData = new FormData();
      formData.append('file', blob, 'Untitled spreadsheet - Sheet1 (3).csv');
      formData.append('purpose', 'assistants');

      const response = await fetch('https://api.openai.com/v1/files', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GPT_CONFIG.apiKey}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      
      // Files expire after 24 hours
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      return {
        fileId: data.id,
        expiresAt,
        success: true,
      };
    } catch (error) {
      console.error('Error uploading file to OpenAI:', error);
      return {
        fileId: '',
        expiresAt: new Date(),
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Create a Vector Store with the uploaded file
   */
  static async createVectorStore(fileId: string): Promise<string | null> {
    try {
      const response = await fetch('https://api.openai.com/v1/vector_stores', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GPT_CONFIG.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          name: 'Clothing Items Vector Store',
          file_ids: [fileId]
        })
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      return data.id;
    } catch (error) {
      console.error('Error creating vector store:', error);
      return null;
    }
  }

  static async getFileId(): Promise<string | null> {
    try {
      // Check cache first
      const cachedFileId = await this.getCachedFileId();
      if (cachedFileId) {
        return cachedFileId;
      }

      // Get clothing items from database
      const items = await clothingService.getClothingItems(1000);
      if (items.length === 0) {
        console.warn('No clothing items found for file upload');
        return null;
      }

      // Upload to OpenAI
      const result = await this.uploadFileToOpenAI(items);
      
      if (result.success) {
        await this.cacheFileId(result.fileId, result.expiresAt);
        return result.fileId;
      } else {
        console.error('Failed to upload file to OpenAI:', result.error);
        return null;
      }
    } catch (error) {
      console.error('Error getting OpenAI file ID:', error);
      return null;
    }
  }

  static async refreshFile(): Promise<string | null> {
    try {
      // Clear cache
      // ...removed AsyncStorage cache removal...
      
      // Upload new file
      return await this.getFileId();
    } catch (error) {
      console.error('Error refreshing OpenAI file:', error);
      return null;
    }
  }

  /**
   * Get Vector Store ID for CSV files
   */
  static async getVectorStoreId(): Promise<string> {
    try {
      // Read the actual vector store ID from the file
      const vectorStoreId = 'vs_694c622c32848191bb63542060b7a1aa';
      return vectorStoreId;
    } catch (error) {
      console.error('Error getting Vector Store ID:', error);
      throw error;
    }
  }
}
