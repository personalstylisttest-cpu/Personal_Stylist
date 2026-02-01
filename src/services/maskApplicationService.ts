/**
 * Service for applying masks to images to generate color crops
 * 
 * Since PicWish returns grayscale masks, we need to apply these masks
 * to the original image to extract color segments.
 * 
 * Options:
 * 1. Backend service (recommended): Deploy a Node.js service with sharp/canvas
 * 2. Cloud service: Use Cloudinary, Imgix, or similar
 * 3. Supabase Edge Function: Use Supabase Functions for serverless processing
 */

import { Platform } from 'react-native';
import config from '@/config/envConfig';

export interface MaskApplicationResult {
  success: boolean;
  colorCropUrl?: string;
  error?: string;
}

export class MaskApplicationService {
  /**
   * Apply mask to original image to create color crop
   * 
   * @param originalImageUrl - URL to the original color image
   * @param maskUrl - URL to the grayscale mask from PicWish
   * @param partName - Name of the clothing part (for logging)
   * @returns URL to the color crop image
   */
  static async applyMask(
    originalImageUrl: string,
    maskUrl: string,
    partName: string
  ): Promise<string> {
    try {

      // Option 1: Use backend service (recommended)
      // Use configured URL or default to known backend URL
      const backendUrl = config.maskApplyBackendUrl || this.getBackendUrl() || 'http://192.168.29.83:3001';
      if (backendUrl) {
        return await this.applyMaskViaBackend(originalImageUrl, maskUrl, backendUrl, partName);
      }

      // Option 2: Use Cloudinary or similar service
      const cloudinaryCloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
      if (cloudinaryCloudName) {
        return await this.applyMaskViaCloudinary(originalImageUrl, maskUrl, cloudinaryCloudName);
      }

      // Option 3: Use Supabase Edge Function
      const supabaseFunctionUrl = config.supabaseFunctionApplyMask;
      if (supabaseFunctionUrl) {
        return await this.applyMaskViaSupabaseFunction(originalImageUrl, maskUrl, supabaseFunctionUrl);
      }

      // Fallback: Return original image URL
      // TODO: Implement proper mask application
      console.warn('⚠️ No mask application service configured. Using original image as placeholder.');
      console.warn('   To enable color crops, configure one of:');
      console.warn('   - EXPO_PUBLIC_MASK_APPLY_BACKEND_URL (backend service)');
      console.warn('   - EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME (Cloudinary)');
      console.warn('   - EXPO_PUBLIC_SUPABASE_FUNCTION_APPLY_MASK (Supabase Function)');
      
      return originalImageUrl;
      
    } catch (error) {
      console.error('Failed to apply mask:', error);
      // Fallback to original image
      return originalImageUrl;
    }
  }

  /**
   * Apply mask using backend service
   */
  private static async applyMaskViaBackend(
    originalImageUrl: string,
    maskUrl: string,
    backendUrl: string,
    partName?: string
  ): Promise<string> {
    try {
      
      const response = await fetch(`${backendUrl}/apply-mask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          original_image_url: originalImageUrl,
          mask_url: maskUrl,
          part_name: partName, // Use the actual part name (top, bottom, shoes, accessories)
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Backend service failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      
      
      if (!result.success) {
        throw new Error(result.error || 'Mask application failed');
      }

      // Backend returns color_crop_url - this is the extracted part photo (not mask!)
      const colorCropUrl = result.color_crop_url;
      
      if (!colorCropUrl) {
        console.warn(`⚠️ Backend returned success but no color_crop_url`);
        throw new Error('Backend did not return color_crop_url');
      }
      
      return colorCropUrl;
    } catch (error) {
      console.error('Backend mask application failed:', error);
      console.warn('⚠️ Falling back to original image URL');
      return originalImageUrl;
    }
  }

  /**
   * Apply mask using Cloudinary
   * Note: Requires Cloudinary account and proper configuration
   */
  private static async applyMaskViaCloudinary(
    originalImageUrl: string,
    maskUrl: string,
    cloudName: string
  ): Promise<string> {
    try {
      // Cloudinary transformation: composite mask over original
      // Format: https://res.cloudinary.com/{cloud_name}/image/fetch/{transformations}/{image_url}
      
      // Fetch mask and use it as overlay
      // This is a simplified version - full implementation would require:
      // 1. Upload both images to Cloudinary
      // 2. Use composite transformation with mask as overlay
      // 3. Apply the mask as an alpha channel
      
      console.warn('Cloudinary mask application not fully implemented yet');
      return originalImageUrl;
    } catch (error) {
      console.error('Cloudinary mask application failed:', error);
      return originalImageUrl;
    }
  }

  /**
   * Apply mask using Supabase Edge Function
   */
  private static async applyMaskViaSupabaseFunction(
    originalImageUrl: string,
    maskUrl: string,
    functionUrl: string
  ): Promise<string> {
    try {
      // Get Supabase anon key from environment
      const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
      
      
      const response = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'apikey': supabaseAnonKey,
        },
        body: JSON.stringify({
          original_image_url: originalImageUrl,
          mask_url: maskUrl,
          part_name: 'clothing-item',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Supabase function failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Mask application failed');
      }

      return result.color_crop_url || originalImageUrl;
    } catch (error) {
      console.error('Supabase function mask application failed:', error);
      console.warn('⚠️ Falling back to original image URL');
      return originalImageUrl;
    }
  }

  /**
   * Get backend URL, converting localhost to proper format for React Native
   */
  private static getBackendUrl(): string | undefined {
    const envUrl = process.env.EXPO_PUBLIC_MASK_APPLY_BACKEND_URL;
    
    if (!envUrl) {
      return undefined;
    }

    // If URL contains localhost or 127.0.0.1, provide helpful warning
    if (envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
      console.warn('⚠️ WARNING: localhost/127.0.0.1 URLs do not work in React Native!');
      console.warn('   Use your computer\'s IP address instead:');
      console.warn('   - Windows: ipconfig (look for IPv4 Address)');
      console.warn('   - Mac/Linux: ifconfig (look for inet)');
      console.warn('   - Example: http://192.168.1.100:3001');
      console.warn('   - Or deploy backend to a public URL (Railway, Render, etc.)');
      
      // Still return the URL but it will fail - this helps with debugging
      return envUrl;
    }

    return envUrl;
  }

  /**
   * Quick solution: Use the mask URL as-is if PicWish supports it
   * Check if PicWish has an option to return color images
   */
  static async checkPicWishColorOption(maskUrl: string): Promise<string | null> {
    // If PicWish API supports returning color images directly,
    // this method could check for that option
    return null;
  }
}

