import { wardrobePhotoService } from './database';
import config from '@/config/envConfig';
import { supabase } from '@/config/supabase';
// Use legacy API for SDK 54+ compatibility (readAsStringAsync/downloadAsync moved)
import * as FileSystem from 'expo-file-system/legacy';

export type ExtractionStage = 'uploading' | 'processing' | 'extracting' | 'storing' | 'complete' | 'error';

export interface ExtractionProgress {
  stage: ExtractionStage;
  progress: number;
  message: string;
  current_item?: string;
}

export interface ExtractedItem {
  category: 'Top' | 'Bottom' | 'Shoes';
  item_name: string;
  description: string;
  image_url: string; // URL of uploaded image from base64
}

interface ItemDetail {
  category: 'Top' | 'Bottom' | 'Shoes';
  item_name: string;
  description: string;
  available: boolean;
}

export interface OpenAIExtractionResult {
  success: boolean;
  extracted_items: ExtractedItem[];
  processing_time: number;
  error?: string;
}

export class OpenAIOutfitExtractionService {
  /**
   * Main extraction method - uses only OpenAI API
   */
  static async extractAndStore(
    userId: string,
    imageUrl: string,
    onProgress?: (p: ExtractionProgress) => void
  ): Promise<OpenAIExtractionResult> {
    const start = Date.now();
    try {
      onProgress?.({ stage: 'uploading', progress: 10, message: 'Analyzing image with AI...' });

      // Step 1: Get item details (no images) with availability flags
      onProgress?.({ stage: 'processing', progress: 30, message: 'Detecting clothing items...' });
      const itemDetails = await this.extractItemDetails(imageUrl, onProgress);

      if (itemDetails.length === 0) {
        throw new Error('No clothing details were extracted from the image');
      }


      // Step 2: For each available item, generate a clean crop using Images Edits API
      onProgress?.({ stage: 'extracting', progress: 55, message: 'Generating item images...' });
      const generatedItems: ExtractedItem[] = [];
      const availableItems = itemDetails.filter(d => d.available === true);
      for (let i = 0; i < availableItems.length; i++) {
        const detail = availableItems[i];
        onProgress?.({
          stage: 'extracting',
          progress: 55 + Math.round((i / Math.max(1, availableItems.length)) * 15),
          message: `Generating image for ${detail.category}...`,
          current_item: detail.item_name
        });

        try {
          const uploadedUrl = await this.generateAndUploadItemImage(detail.category, imageUrl, i);
          generatedItems.push({
            category: detail.category,
            item_name: detail.item_name,
            description: detail.description,
            image_url: uploadedUrl
          });
        } catch (genErr) {
          console.error(`❌ Failed generating image for ${detail.category}:`, genErr);
          // Fallback: use the original image URL so we don't fail the entire flow
          generatedItems.push({
            category: detail.category,
            item_name: detail.item_name,
            description: detail.description,
            image_url: imageUrl
          });
        }
      }

      // Do not hard-fail if nothing generated; allow empty results (UI can handle)

      // Step 3: Save each generated item to database separately
      onProgress?.({ stage: 'storing', progress: 75, message: 'Saving to your wardrobe...' });
      
      for (let i = 0; i < generatedItems.length; i++) {
        const item = generatedItems[i];
        onProgress?.({ 
          stage: 'storing', 
          progress: 75 + Math.round((i / generatedItems.length) * 20), 
          message: `Saving ${item.item_name}...`,
          current_item: item.item_name
        });
        
        // Map category to part name for database
        const partName = this.mapCategoryToPart(item.category as string);
        
        const extractedTags = {
          extraction_method: 'openai_vision+image_edits',
          processing_time_ms: Date.now() - start,
          parts_summary: [{
            part: partName,
            category: item.category,
            name: item.item_name,
            description: item.description,
            confidence: 1.0
          }],
        };
        
        // Create extracted_outfit_images format
        const extractedOutfitImages = [{
          part: partName,
          category: item.category,
          item_name: item.item_name, // Primary name field
          gpt_name: item.item_name, // Also save as gpt_name for backward compatibility
          description: item.description,
          cropped_url: item.image_url,
          confidence: 1.0
        }];

        // Save each item separately
        await wardrobePhotoService.addPhoto(userId, imageUrl, {
          ...extractedTags,
          extracted_items: extractedOutfitImages,
        });
      }

      onProgress?.({ stage: 'complete', progress: 100, message: 'Outfit extracted successfully!' });
      return { 
        success: true, 
        extracted_items: generatedItems, 
        processing_time: Date.now() - start 
      };
    } catch (error) {
      console.error('❌ Extraction failed:', error);
      onProgress?.({ stage: 'error', progress: 0, message: 'Extraction failed' });
      return { 
        success: false, 
        extracted_items: [], 
        processing_time: Date.now() - start, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Step 1: Extract item details (no images) using OpenAI API
   */
  private static async extractItemDetails(
    originalImageUrl: string,
    onProgress?: (p: ExtractionProgress) => void
  ): Promise<ItemDetail[]> {
    try {
      const apiKey = config.openaiApiKey || process.env.EXPO_PUBLIC_OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error('OpenAI API key not found');
      }

      const prompt = `Analyze this uploaded photo and extract the details of clothing items and shoes.

I need 3 separate details:

1. Top clothes only (no background, no person)
2. Bottom clothes only (no background, no person)
3. Shoes only (if visible)

For each detected category, provide strictly this JSON shape:
- "category": one of "Top", "Bottom", "Shoes"
- "item_name": a concise item name (e.g., "Striped Polo Shirt")
- "description": a short descriptive line
- "available": boolean indicating if the category is present in the photo

If any category does not appear in the photo, include it with "available": false and empty strings for name/description, or omit it.

Return ONLY a JSON array of 0-3 objects. No markdown, no code blocks, no explanations.`;

      onProgress?.({ stage: 'processing', progress: 40, message: 'Calling OpenAI API...' });

      // Convert local image to base64 if needed
      let imageDataUrl = originalImageUrl;
      if (originalImageUrl.startsWith('file://') || originalImageUrl.startsWith('content://')) {
        imageDataUrl = await this.convertLocalImageToBase64(originalImageUrl);
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config.openaiModel || 'gpt-4o',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: prompt
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: imageDataUrl,
                    detail: 'high'
                  }
                }
              ]
            }
          ],
          // Do not include max_tokens or temperature
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API Error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      const content = data.choices[0].message.content;

      // Parse JSON response
      let items: any[];
      try {
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          items = parsed;
        } else {
          const jsonMatch = content.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            items = JSON.parse(jsonMatch[0]);
          } else {
            throw new Error('No JSON array found in response');
          }
        }
      } catch (parseError) {
        console.error('❌ Failed to parse JSON response:', parseError);
        console.error('Response content:', content);
        throw new Error('Failed to parse OpenAI response as JSON');
      }

      // Normalize and return details
      const details: ItemDetail[] = [];
      for (const raw of items) {
        if (!raw || !raw.category) continue;
        const category = String(raw.category).toLowerCase();
        let normalizedCategory: ItemDetail['category'] | null = null;
        if (category.includes('top')) normalizedCategory = 'Top';
        else if (category.includes('bottom')) normalizedCategory = 'Bottom';
        else if (category.includes('shoe')) normalizedCategory = 'Shoes';
        if (!normalizedCategory) continue;

        details.push({
          category: normalizedCategory,
          item_name: (raw.item_name || '').toString(),
          description: (raw.description || '').toString(),
          available: Boolean(raw.available)
        });
      }

      return details;
    } catch (error) {
      console.error('❌ OpenAI details extraction failed:', error);
      throw error;
    }
  }

  /**
   * Step 2: Generate clean item image via Images Edits API and upload to storage
   */
  private static async generateAndUploadItemImage(
    category: 'Top' | 'Bottom' | 'Shoes',
    originalImageUrl: string,
    index: number
  ): Promise<string> {
    const apiKey = config.openaiApiKey || process.env.EXPO_PUBLIC_OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OpenAI API key not found');
    }

    const prompts: Record<'Top' | 'Bottom' | 'Shoes', string> = {
      Top: 'Analyze this uploaded photo and extract the clothing items which can be worn on the top portion of the body. I need a clean generated image of only the top garment, no background, no person. The extracted item image must match exactly the top garment in the original photo.',
      Bottom: 'Analyze this uploaded photo and extract the clothing items which can be worn on the bottom portion of the body. I need a clean generated image of only the bottom garment, no background, no person. The extracted item image must match exactly the bottom garment in the original photo.',
      Shoes: 'Analyze this uploaded photo and extract the shoes items. I need a clean generated image of only the shoes, no background, no person. The extracted item image must match exactly the shoes in the original photo.'
    };

    // Prepare multipart form-data
    const form = new FormData();
    form.append('model', 'gpt-image-1' as any);
    form.append('prompt', prompts[category] as any);
    form.append('size', '1024x1024' as any);

    // Ensure we have a local file URI for the image
    let localUri = originalImageUrl;
    if (!originalImageUrl.startsWith('file://') && !originalImageUrl.startsWith('content://')) {
      // Download to cache first
      const filename = `source-${Date.now()}-${index}.jpg`;
      const target = `${FileSystem.cacheDirectory}${filename}`;
      try {
        const dl = await FileSystem.downloadAsync(originalImageUrl, target);
        localUri = dl.uri;
      } catch (e) {
        console.error('Failed to download image for edits API:', e);
        throw e;
      }
    }

    // Append the image file (React Native FormData shape) - cast to any for TS
    form.append('image', ({
      uri: localUri,
      name: 'image.jpg',
      type: 'image/jpeg'
    } as any));

    const resp = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        // Let fetch set the correct multipart boundary Content-Type
      } as any,
      body: form as any
    });

    if (!resp.ok) {
      const errorText = await resp.text();
      throw new Error(`OpenAI Images Edits Error: ${resp.status} - ${errorText}`);
    }

    const json = await resp.json();
    // Prefer base64 if present; otherwise accept URL and download it
    const b64 = json?.data?.[0]?.b64_json;
    if (b64 && typeof b64 === 'string') {
      const uploadedUrl = await this.uploadBase64Image(b64, category, index);
      return uploadedUrl;
    }

    const url = json?.data?.[0]?.url;
    if (url && typeof url === 'string') {
      // Download to cache, read as base64, then upload
      const filename = `generated-${Date.now()}-${index}.png`;
      const target = `${FileSystem.cacheDirectory}${filename}`;
      const dl = await FileSystem.downloadAsync(url, target);
      const base64 = await FileSystem.readAsStringAsync(dl.uri, {
        // @ts-ignore
        encoding: 'base64'
      });
      const uploadedUrl = await this.uploadBase64Image(base64, category, index);
      return uploadedUrl;
    }

    throw new Error('Images API did not return b64_json or url');
  }

  /**
   * Upload base64 image to Supabase Storage
   */
  private static async uploadBase64Image(
    base64Data: string,
    category: string,
    index: number
  ): Promise<string> {
    try {
      // Clean base64 string (remove data URL prefix if present)
      let cleanBase64 = base64Data.trim();
      if (cleanBase64.includes(',')) {
        cleanBase64 = cleanBase64.split(',')[1];
      }

      // Convert base64 to Uint8Array (RN-safe, no global atob dependency)
      const byteArray = this.base64ToUint8Array(cleanBase64);

      // Generate unique filename
      const timestamp = Date.now();
      const categoryLower = category.toLowerCase().replace(/\s+/g, '-');
      const fileName = `openai-extractions/${timestamp}-${categoryLower}-${index}.png`;

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from('wardrobe-photos')
        .upload(fileName, byteArray, {
          contentType: 'image/png',
          upsert: false
        });

      if (error) {
        console.error('Supabase upload error:', error);
        // Fallback if bucket is missing: return data URL so UI can still display
        if ((error as any)?.message?.toLowerCase?.().includes('bucket not found')) {
          console.warn('⚠️ Supabase bucket not found. Falling back to data URL for image.');
          return `data:image/png;base64,${cleanBase64}`;
        }
        throw new Error(`Failed to upload image: ${error.message}`);
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('wardrobe-photos')
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      console.error('❌ Failed to upload base64 image:', error);
      // Final fallback: return data URL
      const safe = typeof base64Data === 'string' ? base64Data.trim() : '';
      const payload = safe.includes(',') ? safe.split(',')[1] : safe;
      return `data:image/png;base64,${payload}`;
    }
  }

  /**
   * Base64 -> Uint8Array converter without relying on global atob (works in RN)
   */
  private static base64ToUint8Array(b64: string): Uint8Array {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
    let output: number[] = [];
    let buffer = 0;
    let accumulatedBits = 0;
    for (let i = 0; i < b64.length; i++) {
      const c = b64.charAt(i);
      const value = chars.indexOf(c);
      if (value === -1) continue; // skip non-base64 chars just in case
      if (c === '=') break;
      buffer = (buffer << 6) | value;
      accumulatedBits += 6;
      if (accumulatedBits >= 8) {
        accumulatedBits -= 8;
        const byte = (buffer >> accumulatedBits) & 0xff;
        output.push(byte);
      }
    }
    return new Uint8Array(output);
  }

  /**
   * Convert local image to base64 data URL
   */
  private static async convertLocalImageToBase64(imageUrl: string): Promise<string> {
    try {
      // Use string literal to avoid SDK differences where EncodingType may be undefined
      const base64 = await FileSystem.readAsStringAsync(imageUrl, {
        // @ts-ignore - Expo accepts the string literal 'base64'
        encoding: 'base64'
      });
      // Return as data URL
      return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
      console.error('Failed to convert local image to base64:', error);
      throw error;
    }
  }

  /**
   * Map category to part name for database
   */
  private static mapCategoryToPart(category: string): 'top' | 'bottom' | 'shoes' | 'accessories' {
    const catLower = category.toLowerCase();
    if (catLower.includes('top')) return 'top';
    if (catLower.includes('bottom')) return 'bottom';
    if (catLower.includes('shoe')) return 'shoes';
    return 'top'; // Default fallback
  }
}

