import config from '@/config/envConfig';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { supabase } from '@/config/supabase';

export interface PicWishSegmentResult {
  success: boolean;
  segments?: PicWishSegment[];
  class_masks?: PicWishClassMasks; // New format from actual API response
  error?: string;
}

export interface PicWishSegment {
  category: string;
  confidence: number;
  mask_url: string;
  bounding_box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface PicWishClassMasks {
  acc?: string;      // Accessories mask URL
  bottoms?: string;  // Bottoms mask URL
  clothes?: string;  // All clothes mask URL
  tops?: string;     // Tops mask URL
  body?: string;     // Body mask URL (if exists)
  face?: string;     // Face mask URL (if exists)
  hair?: string;     // Hair mask URL (if exists)
  shoes?: string;    // Shoes mask URL (if exists)
  others?: string;    // Others mask URL (if exists)
}

export class PicWishService {
  private static readonly API_KEY = config.picWishApiKey || process.env.EXPO_PUBLIC_PICWISH_API_KEY;
  // Correct endpoint from PicWish documentation: https://picwish.com/clothing-segmentation-api-doc#
  private static readonly API_URL = process.env.EXPO_PUBLIC_PICWISH_API_URL || 'https://techhk.aoscdn.com/api/tasks/visual/clothing-segmentation';
  
  /**
   * Segment clothing from an image using PicWish API
   */
  static async segmentClothing(imageUrl: string): Promise<PicWishSegmentResult> {
    try {
      // On web, third-party APIs without CORS will fail with Network request errors
      if (Platform.OS === 'web') {
        console.warn('PicWish is skipped on web due to CORS. Falling back to alternative extractor.');
        return { success: false, error: 'PicWish not supported on web (CORS). Use native device or fallback.' };
      }

      
      if (!this.API_KEY) {
        throw new Error('PicWish API key not found. Please set EXPO_PUBLIC_PICWISH_API_KEY in your .env file.');
      }

      // Prepare payload: use URL for remote images
      // For local files, upload to Supabase Storage first to get a URL
      const isLocalFile = imageUrl.startsWith('file://') || imageUrl.startsWith('content://');
      
      let finalImageUrl = imageUrl;
      
      if (isLocalFile) {
        // Try to upload to storage first (if bucket exists), otherwise use base64
        try {
          finalImageUrl = await this.uploadLocalImageToStorage(imageUrl);
        } catch (uploadError: any) {
          // Storage bucket might not exist - that's okay, we'll use base64
          if (uploadError?.message?.includes('Bucket not found') || uploadError?.message?.includes('not found') || uploadError?.message?.includes('wardrobe-photos')) {
            // Silently fall back to base64 - this is expected if bucket doesn't exist
          } else {
            console.warn('⚠️ Storage upload failed, falling back to base64:', uploadError?.message || 'Unknown error');
          }
          // Continue to base64 encoding below
          finalImageUrl = imageUrl; // Reset to original URL for base64 encoding
        }
        
        // If we still have a local file URL, use base64 encoding
        if (finalImageUrl === imageUrl || finalImageUrl.startsWith('file://') || finalImageUrl.startsWith('content://')) {
          // convertImageToBase64 already returns a cleaned base64 string, no need to clean again
          const cleanBase64 = await this.convertImageToBase64(imageUrl);
          
          // Validate base64 length
          if (cleanBase64.length < 100) {
            throw new Error('Base64 string too short - image may be corrupted');
          }
          
          // Ensure proper padding (base64 must be multiple of 4)
          const paddedBase64 = this.ensureBase64Padding(cleanBase64);
          
          // PicWish API expects base64 string WITHOUT data URI prefix
          // Based on API docs: just the base64 string, not "data:image/jpeg;base64,..."
          const payload = { image_base64: paddedBase64 };
          
          const response = await fetch(this.API_URL, {
            method: 'POST',
            headers: {
              'X-API-KEY': this.API_KEY,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });
          
          if (!response.ok) {
            const errorText = await response.text();
            console.error('PicWish API Error:', response.status, errorText);
            // Log first 200 chars of base64 for debugging (not full string)
            console.error('Base64 preview (first 200 chars):', paddedBase64.substring(0, 200));
            throw new Error(`PicWish API failed: ${response.status} - ${errorText}`);
          }
          
          const result = await response.json();
          return await this.handlePicWishResponse(result);
        }
      }
      
      // Use image_url (either original or uploaded to storage)
      const payload = { image_url: finalImageUrl };

      // Use JSON payload (based on your successful Postman test)
      const response = await fetch(this.API_URL, {
        method: 'POST',
        headers: {
          'X-API-KEY': this.API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('PicWish API Error:', response.status, errorText);
        throw new Error(`PicWish API failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      
      return await this.handlePicWishResponse(result);
      
    } catch (error) {
      console.error('❌ PicWish segmentation failed:', error);
      
      // Detect DNS errors and provide helpful message
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      if (errorMessage.includes('ENOTFOUND') || errorMessage.includes('getaddrinfo')) {
        return {
          success: false,
          error: `DNS resolution failed for ${this.API_URL}. Please verify:\n1. Correct API endpoint in PicWish documentation\n2. Network connectivity\n3. API endpoint URL in .env as EXPO_PUBLIC_PICWISH_API_URL`
        };
      }
      
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Upload local image to Supabase Storage and return public URL
   * Returns the public URL if successful, throws error if bucket doesn't exist or upload fails
   */
  private static async uploadLocalImageToStorage(imageUrl: string): Promise<string> {
    try {
      // Read file as base64
      const base64 = await FileSystem.readAsStringAsync(imageUrl, {
        encoding: FileSystem.EncodingType.Base64
      });
      
      // Clean the base64 string first
      const cleanBase64 = this.cleanBase64String(base64);
      
      // Convert base64 to Uint8Array for upload
      const byteCharacters = atob(cleanBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      
      // Generate unique filename
      const fileName = `temp-uploads/${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
      
      // Upload to Supabase Storage
      // Note: If bucket doesn't exist, this will throw "Bucket not found" error
      const { data, error } = await supabase.storage
        .from('wardrobe-photos')
        .upload(fileName, byteArray, {
          contentType: 'image/jpeg',
          upsert: false
        });
      
      if (error) {
        // Re-throw with more context, but make it clear this is expected and handled
        if (error.message?.includes('not found') || error.message?.includes('Bucket') || error.message?.includes('wardrobe-photos')) {
          const bucketError = new Error(`Storage bucket 'wardrobe-photos' not found. Please create it in Supabase Dashboard → Storage`);
          // Don't log this as an error since we handle it gracefully
          throw bucketError;
        }
        throw error;
      }
      
      // Get public URL
      const { data: urlData } = supabase.storage
        .from('wardrobe-photos')
        .getPublicUrl(fileName);
      
      return urlData.publicUrl;
    } catch (error: any) {
      // Only log as error if it's not a bucket not found error (which we handle gracefully)
      if (error?.message?.includes('wardrobe-photos') || error?.message?.includes('not found') || error?.message?.includes('Bucket')) {
        // This is expected - bucket doesn't exist, we'll use base64 instead
        throw error; // Re-throw to be caught by caller
      }
      console.error('Failed to upload image to storage:', error);
      throw error;
    }
  }

  /**
   * Clean base64 string - remove whitespace, validate format
   */
  private static cleanBase64String(base64: string): string {
    if (!base64 || typeof base64 !== 'string') {
      throw new Error('Invalid base64 input: not a string');
    }
    
    // Remove data URI prefix if present
    let clean = base64.replace(/^data:image\/[a-z]+;base64,/, '');
    
    // Remove all whitespace (spaces, newlines, tabs, etc.)
    clean = clean.replace(/\s/g, '');
    
    // Remove any non-base64 characters that might have been added
    clean = clean.replace(/[^A-Za-z0-9+/=]/g, '');
    
    // Validate base64 format - must only contain A-Z, a-z, 0-9, +, /, =
    if (!/^[A-Za-z0-9+/=]+$/.test(clean)) {
      console.warn('⚠️ Base64 contains invalid characters, attempting extraction...');
      // Try to extract the longest valid base64 sequence
      const matches = clean.match(/[A-Za-z0-9+/=]+/g);
      if (matches && matches.length > 0) {
        // Use the longest match
        clean = matches.reduce((longest, current) => current.length > longest.length ? current : longest, '');
      } else {
        throw new Error('No valid base64 characters found in input');
      }
    }
    
    // Ensure minimum length
    if (clean.length < 100) {
      throw new Error(`Base64 string too short (${clean.length} chars) - likely corrupted`);
    }
    
    return clean;
  }

  /**
   * Ensure base64 string has proper padding
   */
  private static ensureBase64Padding(base64: string): string {
    // Base64 strings must be multiples of 4 characters
    // Add padding if needed
    const remainder = base64.length % 4;
    if (remainder > 0) {
      return base64 + '='.repeat(4 - remainder);
    }
    return base64;
  }

  /**
   * Convert image URL to base64 (fallback method)
   */
  private static async convertImageToBase64(imageUrl: string): Promise<string> {
    try {
      // If local file, use Expo FileSystem for reliable base64 on native
      if (imageUrl.startsWith('file://') || imageUrl.startsWith('content://')) {
        // Use legacy API for compatibility (Expo SDK 54+)
        const base64 = await FileSystem.readAsStringAsync(imageUrl, { 
          encoding: FileSystem.EncodingType.Base64 
        });
        
        // Validate and clean base64 string
        if (!base64 || base64.length === 0) {
          throw new Error('Empty base64 string returned from FileSystem');
        }
        
        return this.cleanBase64String(base64);
      }

      // Remote URL fallback: fetch and convert to base64
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status}`);
      }

      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          // Extract base64 part (remove data URI prefix)
          const base64Part = dataUrl.split(',')[1];
          if (!base64Part) {
            reject(new Error('Failed to extract base64 from data URL'));
            return;
          }
          resolve(this.cleanBase64String(base64Part));
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error('Failed to convert image to base64:', error);
      throw error;
    }
  }

  /**
   * Handle PicWish API response
   * Returns a result or throws an error if async polling is needed
   */
  private static async handlePicWishResponse(result: any): Promise<PicWishSegmentResult> {
    // Handle response - check for class_masks (your actual response format)
    if (result.class_masks) {
      // Direct response with class_masks
      return {
        success: true,
        class_masks: result.class_masks,
        segments: this.mapClassMasksToSegments(result.class_masks)
      };
    }
    
    // Handle async response - check if task_id is returned
    if (result.data?.task_id || result.task_id) {
      const taskId = result.data?.task_id || result.task_id;
      // Poll for result
      return await this.pollForResult(taskId);
    }
    
    // Handle sync response with data wrapper
    if (result.data?.class_masks) {
      return {
        success: true,
        class_masks: result.data.class_masks,
        segments: this.mapClassMasksToSegments(result.data.class_masks)
      };
    }
    
    // Fallback to segments format
    return {
      success: true,
      segments: result.segments || []
    };
  }

  /**
   * Poll for async task result
   */
  private static async pollForResult(taskId: string, maxAttempts: number = 60): Promise<PicWishSegmentResult> {
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // Wait 1 second before first attempt, then 1 second between attempts
      if (attempt > 0) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      try {
        // Poll endpoint: GET /api/tasks/visual/clothing-segmentation/{task_id}
        const pollUrl = `${this.API_URL}/${taskId}`;
        
        const response = await fetch(pollUrl, {
          method: 'GET',
          headers: {
            'X-API-KEY': this.API_KEY,
          },
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.warn(`⚠️ Polling attempt ${attempt + 1} failed (${response.status}): ${errorText}`);
          // Continue polling unless it's a 404 (task not found) or 400 (bad request)
          if (response.status === 404 || response.status === 400) {
            return {
              success: false,
              error: `Task not found or invalid: ${errorText}`
            };
          }
          continue; // Try again for other errors
        }

        const result = await response.json();
          status: result.status,
          state: result.data?.state,
          has_class_masks: !!result.data?.class_masks
        });
        
        // Check if processing is complete (state === 1 means completed)
        if (result.data?.state === 1 || result.data?.class_masks) {
          return {
            success: true,
            class_masks: result.data.class_masks || result.class_masks,
            segments: this.mapClassMasksToSegments(result.data?.class_masks || result.class_masks || {})
          };
        }
        
        // Still processing (state === 0 means processing)
        if (result.data?.state === 0 || result.status === 200) {
          continue; // Keep polling
        }
        
        // Check for error states
        if (result.data?.state === 2 || result.status !== 200) {
          return {
            success: false,
            error: `Task failed: ${result.message || 'Unknown error'}`
          };
        }
      } catch (error) {
        console.warn(`⚠️ Polling error on attempt ${attempt + 1}, retrying...`, error);
        // Continue polling on network errors
      }
    }
    
    console.error(`❌ Polling timeout after ${maxAttempts} attempts`);
    return {
      success: false,
      error: `Polling timeout - task took too long to complete (${maxAttempts} seconds)`
    };
  }

  /**
   * Map class_masks to segments format for backward compatibility
   */
  private static mapClassMasksToSegments(classMasks: PicWishClassMasks): PicWishSegment[] {
    const segments: PicWishSegment[] = [];
    
    if (classMasks.tops) {
      segments.push({
        category: 'tops',
        confidence: 0.95,
        mask_url: classMasks.tops,
        bounding_box: { x: 0, y: 0, width: 0, height: 0 } // Will be filled later
      });
    }
    
    if (classMasks.bottoms) {
      segments.push({
        category: 'bottoms',
        confidence: 0.95,
        mask_url: classMasks.bottoms,
        bounding_box: { x: 0, y: 0, width: 0, height: 0 }
      });
    }
    
    if (classMasks.shoes) {
      segments.push({
        category: 'shoes',
        confidence: 0.95,
        mask_url: classMasks.shoes,
        bounding_box: { x: 0, y: 0, width: 0, height: 0 }
      });
    }
    
    if (classMasks.acc) {
      segments.push({
        category: 'accessories',
        confidence: 0.95,
        mask_url: classMasks.acc,
        bounding_box: { x: 0, y: 0, width: 0, height: 0 }
      });
    }
    
    return segments;
  }

  /**
   * Get API quota information
   */
  static async getQuota(): Promise<any> {
    try {
      if (!this.API_KEY) {
        return { error: 'API key not set' };
      }

      const response = await fetch(`${this.API_URL}/quota`, {
        headers: {
          'Authorization': `Bearer ${this.API_KEY}`
        }
      });

      return await response.json();
    } catch (error) {
      console.error('Failed to get quota:', error);
      return { error: 'Failed to get quota' };
    }
  }
}


