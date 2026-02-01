import { PicWishService, PicWishSegment, PicWishClassMasks } from './picWishService';
import { wardrobePhotoService } from './database';
import { MaskApplicationService } from './maskApplicationService';
import config from '@/config/envConfig';

export type ExtractionStage = 'uploading' | 'processing' | 'extracting' | 'storing' | 'complete' | 'error';

export interface ExtractionProgress {
  stage: ExtractionStage;
  progress: number;
  message: string;
  current_item?: string;
}

export interface ExtractedPart {
  part: 'top' | 'bottom' | 'shoes' | 'accessories';
  label: string; // raw label from segmentation or mapped
  gpt_name: string; // AI-generated name
  confidence: number;
  bbox?: { x: number; y: number; width: number; height: number };
  mask_url?: string;
  cropped_url?: string; // color crop (bbox-based for now)
}

export interface PicWishExtractionResult {
  success: boolean;
  extracted_items: ExtractedPart[];
  processing_time: number;
  error?: string;
}

export class PicWishOutfitExtractionService {
  static async extractAndStore(
    userId: string,
    imageUrl: string,
    onProgress?: (p: ExtractionProgress) => void
  ): Promise<PicWishExtractionResult> {
    const start = Date.now();
    try {
      onProgress?.({ stage: 'uploading', progress: 10, message: 'Analyzing image with AI...' });

      // Step 1: Get GPT response with clothing names
      onProgress?.({ stage: 'processing', progress: 20, message: 'Identifying clothing items...' });
      const gptResponse = await this.getGPTResponse(imageUrl);
      const gptItems = this.parseGPTResponse(gptResponse);
      
      // Step 2: Get masks from PicWish API
      onProgress?.({ stage: 'processing', progress: 40, message: 'Extracting clothing segments...' });
      const seg = await PicWishService.segmentClothing(imageUrl);
      if (!seg.success || !seg.class_masks) {
        throw new Error(seg.error || 'PicWish segmentation failed - no class_masks');
      }


      // Step 3: Process each item in class_masks dictionary
      // class_masks keys: "acc", "bottoms", "clothes", "tops"
      onProgress?.({ stage: 'extracting', progress: 50, message: 'Processing segments...' });
      const finalParts: ExtractedPart[] = [];
      const classMasks = seg.class_masks;
      const classMaskKeys = Object.keys(classMasks) as Array<keyof typeof classMasks>;
      

      // Step 4: For each class_mask item, call backend apply-mask
      for (let i = 0; i < classMaskKeys.length; i++) {
        const key = classMaskKeys[i];
        const maskUrl = classMasks[key];
        
        if (!maskUrl) {
          console.warn(`⚠️ No mask URL for key: ${key}`);
          continue;
        }

        // Map class_masks key to part name
        // "acc" -> "accessories", "bottoms" -> "bottom", "tops" -> "top", "clothes" -> "top"
        const partName = this.mapClassMaskKeyToPart(key);
        const gptName = gptItems.get(partName) || '';
        

        onProgress?.({ 
          stage: 'extracting', 
          progress: 50 + Math.round((i / classMaskKeys.length) * 30), 
          message: `Creating color crop for ${gptName || partName}...`, 
          current_item: gptName || partName 
        });

        try {
          // Call backend apply-mask with the class_masks key as part_name
          // Backend will use this key to name the file
          const colorCropUrl = await this.applyMaskToImage(imageUrl, maskUrl, key);
          
          
          // Create ExtractedPart with color_crop_url and GPT name
          finalParts.push({
            part: partName,
            label: key,
            gpt_name: gptName,
            confidence: 0.95,
            mask_url: maskUrl,
            cropped_url: colorCropUrl, // This is the color_crop_url from backend
          });
          
        } catch (error) {
          console.error(`❌ Failed to apply mask for ${key}:`, error);
          // Still save the part even if mask application failed
          finalParts.push({
            part: partName,
            label: key,
            gpt_name: gptName,
            confidence: 0.95,
            mask_url: maskUrl,
            cropped_url: maskUrl, // Fallback to mask URL
          });
        }
      }

      // 5) Store in DB - Save each item as a separate row
      onProgress?.({ stage: 'storing', progress: 85, message: 'Saving to your wardrobe...' });
      
      // Save each clothing item as a separate database row
      for (let i = 0; i < finalParts.length; i++) {
        const part = finalParts[i];
        onProgress?.({ 
          stage: 'storing', 
          progress: 85 + Math.round((i / finalParts.length) * 10), 
          message: `Saving ${part.gpt_name}...`,
          current_item: part.gpt_name
        });
        
        const extractedTags = {
          extraction_method: 'picwish_paid',
          processing_time_ms: Date.now() - start,
          parts_summary: [{ part: part.part, label: part.label, name: part.gpt_name, confidence: part.confidence }],
        };
        
        // Log what we're saving
          part: part.part,
          gpt_name: part.gpt_name,
          cropped_url: part.cropped_url,
          mask_url: part.mask_url,
          has_cropped_url: !!part.cropped_url
        });
        
        // Save each item separately
        await wardrobePhotoService.addPhoto(userId, imageUrl, {
          ...extractedTags,
          extracted_items: [part], // Single item per row - includes cropped_url
        });
        
      }

      onProgress?.({ stage: 'complete', progress: 100, message: 'Outfit extracted successfully!' });
      return { success: true, extracted_items: finalParts, processing_time: Date.now() - start };
    } catch (error) {
      onProgress?.({ stage: 'error', progress: 0, message: 'Extraction failed' });
      return { success: false, extracted_items: [], processing_time: Date.now() - start, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Map PicWish class_masks to ExtractedPart (without color crops - crops generated later)
   */
  private static mapClassMasksToPartsWithoutCrops(classMasks: PicWishClassMasks): ExtractedPart[] {
    const parts: ExtractedPart[] = [];
    
    // Map tops
    if (classMasks.tops) {
      parts.push({
        part: 'top',
        label: 'tops',
        gpt_name: '', // Will be generated in step 3
        confidence: 0.95,
        mask_url: classMasks.tops,
        cropped_url: undefined, // Will be generated in step 4
      });
    }
    
    // Map bottoms
    if (classMasks.bottoms) {
      parts.push({
        part: 'bottom',
        label: 'bottoms',
        gpt_name: '',
        confidence: 0.95,
        mask_url: classMasks.bottoms,
        cropped_url: undefined,
      });
    }
    
    // Map shoes
    if (classMasks.shoes) {
      parts.push({
        part: 'shoes',
        label: 'shoes',
        gpt_name: '',
        confidence: 0.95,
        mask_url: classMasks.shoes,
        cropped_url: undefined,
      });
    }
    
    // Map accessories
    if (classMasks.acc) {
      parts.push({
        part: 'accessories',
        label: 'accessories',
        gpt_name: '',
        confidence: 0.95,
        mask_url: classMasks.acc,
        cropped_url: undefined,
      });
    }
    
    // Map clothes (general clothing mask)
    if (classMasks.clothes && parts.length === 0) {
      // Only use if no specific parts were found
      parts.push({
        part: 'top', // Default to top
        label: 'clothes',
        gpt_name: '',
        confidence: 0.95,
        mask_url: classMasks.clothes,
        cropped_url: undefined,
      });
    }
    
    return parts;
  }

  private static mapSegmentsToParts(segments: PicWishSegment[]): ExtractedPart[] {
    const parts: ExtractedPart[] = [];
    for (const s of segments) {
      const cat = (s.category || '').toLowerCase();
      const part = this.inferPart(cat);
      if (!part) continue;
      parts.push({
        part,
        label: cat || 'clothing',
        gpt_name: '',
        confidence: s.confidence || 0.8,
        bbox: s.bounding_box,
        mask_url: s.mask_url,
        cropped_url: undefined, // Will be generated if mask_url exists
      });
    }
    return this.keepBestPerPart(parts);
  }

  private static inferPart(cat: string): ExtractedPart['part'] | null {
    if (!cat) return null;
    if (/shoe|sneaker|boot|loafer|heel|sandal/.test(cat)) return 'shoes';
    if (/trouser|jean|pant|short|skirt|bottom|legging|chino|cargo/.test(cat)) return 'bottom';
    if (/shirt|t[- ]?shirt|tee|hoodie|sweater|jumper|blouse|top|jacket|coat|cardigan|pullover/.test(cat)) return 'top';
    if (/bag|belt|hat|cap|scarf|watch|glove|sock|accessor/.test(cat)) return 'accessories';
    return null;
  }

  private static keepBestPerPart(items: ExtractedPart[]): ExtractedPart[] {
    const best = new Map<ExtractedPart['part'], ExtractedPart>();
    for (const it of items) {
      const prev = best.get(it.part);
      if (!prev || it.confidence > prev.confidence) best.set(it.part, it);
    }
    return Array.from(best.values());
  }

  /**
   * Apply mask to original image to create color crop
   */
  private static async applyMaskToImage(
    originalImageUrl: string, 
    maskUrl: string, 
    partName: string
  ): Promise<string> {
    return await MaskApplicationService.applyMask(originalImageUrl, maskUrl, partName);
  }

  /**
   * Get GPT response with full API response
   * Step 1: Send image to OpenAI API
   */
  private static async getGPTResponse(imageUrl: string): Promise<string> {
    try {
      const apiKey = config.openaiApiKey || process.env.EXPO_PUBLIC_OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error('OpenAI API key not found');
      }

      const prompt = "Can you tell me the name of outfits/clothes (with the colour) you can find in the image? Please mention for top, bottom, shoes and accessories?";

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
                    url: imageUrl.startsWith('file://') || imageUrl.startsWith('content://') 
                      ? await this.convertLocalImageToBase64(imageUrl)
                      : imageUrl,
                    detail: 'high'
                  }
                }
              ]
            }
          ],
          
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`GPT API Error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      // Use choices[0].message.content as specified
      const content = data.choices[0].message.content;
      return content;
    } catch (error) {
      console.error('❌ GPT API call failed:', error);
      throw error;
    }
  }

  /**
   * Parse GPT response content to extract clothing items
   * Example: "**Top:** Navy blue suit jacket with a white dress shirt."
   */
  private static parseGPTResponse(content: string): Map<string, string> {
    const items = new Map<string, string>();
    
    // Parse format like:
    // - **Top:** Navy blue suit jacket with a white dress shirt.
    // - **Bottom:** Navy blue suit trousers.
    // - **Shoes:** Brown leather dress shoes.
    // - **Accessories:** Sunglasses and a watch.
    
    const patterns = [
      { keywords: ['top', '**top:**'], category: 'top' },
      { keywords: ['bottom', '**bottom:**', 'trouser', 'pant'], category: 'bottom' },
      { keywords: ['shoe', '**shoe', 'footwear'], category: 'shoes' },
      { keywords: ['accessor', '**accessor', 'watch', 'glasses', 'sunglasses'], category: 'accessories' },
    ];

    const lines = content.split('\n');
    
    for (const line of lines) {
      const trimmed = line.trim().toLowerCase();
      if (!trimmed) continue;

      for (const pattern of patterns) {
        if (pattern.keywords.some(kw => trimmed.includes(kw))) {
          // Extract the description after the colon
          const match = line.match(/:\s*(.+)/i);
          if (match && match[1]) {
            const description = match[1].trim().replace(/^[-•*]\s*/, '').replace(/\.$/, '');
            if (description && description.length > 3) {
              items.set(pattern.category, description);
            }
          }
          break;
        }
      }
    }

    return items;
  }

  /**
   * Map class_masks key to part name
   * "acc" -> "accessories", "bottoms" -> "bottom", "tops" -> "top", "clothes" -> "top"
   */
  private static mapClassMaskKeyToPart(key: string): ExtractedPart['part'] {
    const keyLower = key.toLowerCase();
    if (keyLower === 'acc') return 'accessories';
    if (keyLower === 'bottoms') return 'bottom';
    if (keyLower === 'tops' || keyLower === 'clothes') return 'top';
    if (keyLower === 'shoes') return 'shoes';
    // Default fallback
    return 'top';
  }

  /**
   * Parse GPT Vision response to extract clothing items by category
   */
  private static parseGPTVisionResponse(content: string): Map<string, string> {
    const items = new Map<string, string>();
    
    // Look for patterns like "👕 Top", "👖 Bottom", "👟 Footwear", "⌚ Accessories"
    const patterns = [
      { emoji: '👕', category: 'top', keywords: ['top', 'shirt', 'polo', 'blouse', 'sweater', 'hoodie', 'jacket'] },
      { emoji: '👖', category: 'bottom', keywords: ['bottom', 'jean', 'pant', 'trouser', 'short', 'skirt'] },
      { emoji: '👟', category: 'shoes', keywords: ['footwear', 'shoe', 'sneaker', 'boot', 'sandal'] },
      { emoji: '⌚', category: 'accessories', keywords: ['accessor', 'watch', 'glasses', 'hat', 'bag', 'belt'] },
    ];

    const lines = content.split('\n');
    let currentCategory: string | null = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Check if this line indicates a category
      for (const pattern of patterns) {
        if (trimmed.includes(pattern.emoji) || pattern.keywords.some(kw => trimmed.toLowerCase().includes(kw))) {
          currentCategory = pattern.category;
          // Extract the description from the same line or next line
          const description = trimmed.replace(/^[👕👖👟⌚\s]+/, '').replace(/^[A-Za-z\s]+:/, '').trim();
          if (description && description.length > 3) {
            items.set(currentCategory, description);
          }
          break;
        }
      }

      // If we have a current category and this line looks like a description
      if (currentCategory && !items.has(currentCategory)) {
        const description = trimmed.replace(/^[-•]\s*/, '').trim();
        if (description && description.length > 3 && !description.match(/^[👕👖👟⌚]/)) {
          items.set(currentCategory, description);
        }
      }
    }

    return items;
  }

  /**
   * Match GPT item to PicWish part
   */
  private static matchGPTItemToPart(gptItems: Map<string, string>, part: ExtractedPart): string {
    const gptName = gptItems.get(part.part);
    if (gptName) {
      // Clean up the name - remove emojis, extra formatting
      return gptName
        .replace(/^[👕👖👟⌚\s]+/, '')
        .replace(/^[A-Za-z\s]+:/, '')
        .replace(/^[-•]\s*/, '')
        .trim()
        .substring(0, 100); // Limit length
    }
    return '';
  }

  /**
   * Convert local image to base64 data URL for GPT Vision
   */
  private static async convertLocalImageToBase64(imageUrl: string): Promise<string> {
    try {
      const { readAsStringAsync, EncodingType } = await import('expo-file-system/legacy');
      const base64 = await readAsStringAsync(imageUrl, { encoding: EncodingType.Base64 });
      return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
      console.error('Failed to convert image to base64:', error);
      throw error;
    }
  }
}


