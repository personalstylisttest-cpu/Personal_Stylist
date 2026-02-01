import * as FileSystem from 'expo-file-system/legacy';

/**
 * Upload a local image file (file:// or content://) to Supabase Storage and return the public URL.
 * @param imageUrl Local file path
 * @returns Public URL of uploaded image
 */
export async function uploadLocalImageToStorage(imageUrl: string): Promise<string | null> {
  try {
    // Read file as base64
    const base64 = await FileSystem.readAsStringAsync(imageUrl, {
      encoding: FileSystem.EncodingType.Base64
    });
    // Remove data URI prefix if present and whitespace
    let cleanBase64 = base64.replace(/^data:image\/[a-z]+;base64,/, '').replace(/\s/g, '');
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
    const { data, error } = await supabase.storage
      .from('wardrobe-photos')
      .upload(fileName, byteArray, {
        contentType: 'image/jpeg',
        upsert: false
      });
    if (error) {
      if (error.message?.includes('not found') || error.message?.includes('Bucket') || error.message?.includes('wardrobe-photos')) {
        throw new Error(`Storage bucket 'wardrobe-photos' not found. Please create it in Supabase Dashboard → Storage`);
      }
      throw error;
    }
    // Get public URL
    const { data: urlData } = supabase.storage
      .from('wardrobe-photos')
      .getPublicUrl(fileName);
    return urlData.publicUrl;
  } catch (error: any) {
    if (error?.message?.includes('wardrobe-photos') || error?.message?.includes('not found') || error?.message?.includes('Bucket')) {
      throw error;
    }
    console.error('Failed to upload image to storage:', error);
    return null;
  }
}
import { supabase } from '@/config/supabase';

/**
 * Uploads a base64 image string to Supabase Storage and returns the public URL.
 * @param base64String The base64 image string (data:image/...)
 * @param userId The user ID for folder organization
 * @returns The public URL of the uploaded image
 */
export async function uploadBase64ToSupabase(base64String: string, userId: string): Promise<string | null> {
  try {
    if (!base64String.startsWith('data:image')) return null;
    // Extract file extension
    const extMatch = base64String.match(/^data:image\/(\w+);/);
    const ext = extMatch ? extMatch[1] : 'png';
    // Generate a unique filename
    const fileName = `${userId}/wardrobe/${Date.now()}_${Math.floor(Math.random() * 10000)}.${ext}`;
    // Convert base64 to Blob
    const base64Data = base64String.split(',')[1];
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const file = new Blob([byteArray], { type: `image/${ext}` });
    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from('wardrobe-photos')
      .upload(fileName, file, { upsert: true, contentType: `image/${ext}` });
    if (error) throw error;
    // Get public URL
    const { publicUrl } = supabase.storage.from('wardrobe-photos').getPublicUrl(fileName).data;
    return publicUrl || null;
  } catch (error) {
    console.error('Error uploading base64 image to Supabase:', error);
    return null;
  }
}
