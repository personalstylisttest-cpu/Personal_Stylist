// Hybrid Outfit Extraction Service using PicWish (primary) with Hugging Face fallback
import config from '@/config/envConfig';
import { wardrobePhotoService } from './database';
import { PicWishService } from './picWishService';
import { DirectOutfitExtractionService, ExtractedClothingItem, DirectExtractionResult } from './directOutfitExtractionService';

export interface HybridExtractionResult {
  success: boolean;
  extracted_items: ExtractedClothingItem[];
  processing_time: number;
  method_used: 'picwish' | 'huggingface' | 'hybrid';
  error?: string;
}

export interface ExtractionProgress {
  stage: 'uploading' | 'processing' | 'extracting' | 'storing' | 'complete' | 'error';
  progress: number;
  message: string;
  current_item?: string;
}

export class HybridOutfitExtractionService {
  /**
   * Extract outfit using PicWish as primary, Hugging Face as fallback
   */
  static async extractOutfit(
    userId: string,
    imageUrl: string,
    onProgress?: (progress: ExtractionProgress) => void
  ): Promise<HybridExtractionResult> {
    const startTime = Date.now();
    
    try {
      
      // Stage 1: Try PicWish first
      onProgress?.({
        stage: 'processing',
        progress: 20,
        message: 'Attempting clothing segmentation with PicWish...'
      });

      const picWishResult = await this.tryPicWishExtraction(imageUrl, onProgress);
      
      if (picWishResult.success && picWishResult.extracted_items.length > 0) {
        
        onProgress?.({
          stage: 'storing',
          progress: 80,
          message: 'Saving extracted items to wardrobe...'
        });

        await this.storeExtractedItems(userId, imageUrl, picWishResult.extracted_items);
        
        onProgress?.({
          stage: 'complete',
          progress: 100,
          message: 'Outfit extraction completed successfully!'
        });

        return {
          success: true,
          extracted_items: picWishResult.extracted_items,
          processing_time: Date.now() - startTime,
          method_used: 'picwish'
        };
      }

      // Stage 2: Fallback to Hugging Face
      
      onProgress?.({
        stage: 'processing',
        progress: 40,
        message: 'Using Hugging Face as fallback...'
      });

      const hfResult = await DirectOutfitExtractionService.extractOutfitDirectly(
        userId,
        imageUrl,
        (progress) => {
          // Adjust progress to account for previous PicWish attempt
          onProgress?.({
            ...progress,
            progress: 40 + (progress.progress * 0.5) // Map 0-100 to 40-90
          });
        }
      );

      if (hfResult.success) {
        onProgress?.({
          stage: 'complete',
          progress: 100,
          message: 'Outfit extraction completed with Hugging Face!'
        });

        return {
          success: true,
          extracted_items: hfResult.extracted_items,
          processing_time: Date.now() - startTime,
          method_used: 'huggingface'
        };
      }

      // Both methods failed
      throw new Error('Both PicWish and Hugging Face extraction failed');

    } catch (error) {
      console.error('❌ Hybrid Extraction: Failed:', error);
      
      onProgress?.({
        stage: 'error',
        progress: 0,
        message: 'Outfit extraction failed. Please try again.'
      });

      return {
        success: false,
        extracted_items: [],
        processing_time: Date.now() - startTime,
        method_used: 'picwish',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Try extraction with PicWish API
   */
  private static async tryPicWishExtraction(
    imageUrl: string,
    onProgress?: (progress: ExtractionProgress) => void
  ): Promise<DirectExtractionResult> {
    try {
      
      onProgress?.({
        stage: 'processing',
        progress: 30,
        message: 'Analyzing clothing with PicWish...'
      });

      const picWishResult = await PicWishService.segmentClothing(imageUrl);

      if (!picWishResult.success || !picWishResult.segments) {
        return {
          success: false,
          extracted_items: [],
          processing_time: 0,
          error: picWishResult.error || 'PicWish API failed'
        };
      }

      onProgress?.({
        stage: 'extracting',
        progress: 50,
        message: `Processing ${picWishResult.segments.length} clothing items...`
      });

      // Convert PicWish segments to ExtractedClothingItem format
      const extractedItems: ExtractedClothingItem[] = picWishResult.segments.map((segment, index) => {
        onProgress?.({
          stage: 'extracting',
          progress: 50 + (index + 1) / picWishResult.segments!.length * 20,
          message: `Processing item ${index + 1} of ${picWishResult.segments!.length}...`,
          current_item: segment.category
        });

        return {
          item: segment.category,
          category: this.mapCategory(segment.category),
          color: 'unknown', // PicWish may provide this in future
          confidence: segment.confidence,
          extracted_image_url: segment.mask_url,
          bounding_box: {
            x: segment.bounding_box.x,
            y: segment.bounding_box.y,
            width: segment.bounding_box.width,
            height: segment.bounding_box.height
          }
        };
      });

      return {
        success: true,
        extracted_items: extractedItems,
        processing_time: 0
      };

    } catch (error) {
      console.warn('PicWish extraction error:', error);
      return {
        success: false,
        extracted_items: [],
        processing_time: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Map PicWish category to internal category
   */
  private static mapCategory(picWishCategory: string): string {
    const category = picWishCategory.toLowerCase();
    
    // Map common PicWish categories to internal categories
    const categoryMap: Record<string, string> = {
      'shirt': 'shirt',
      'blouse': 'shirt',
      'pants': 'pants',
      'trousers': 'pants',
      'jeans': 'jeans',
      'dress': 'dress',
      'jacket': 'jacket',
      'coat': 'jacket',
      'sweater': 'sweater',
      'hoodie': 'sweater',
      'shorts': 'shorts',
      'skirt': 'skirt',
      'top': 'shirt',
      't-shirt': 'shirt',
      'tshirt': 'shirt'
    };

    return categoryMap[category] || 'clothing';
  }

  /**
   * Store extracted items in database
   */
  private static async storeExtractedItems(
    userId: string,
    originalImageUrl: string,
    extractedItems: ExtractedClothingItem[]
  ): Promise<void> {
    try {
      
      const extractedTags = {
        extraction_method: 'hybrid_picwish_huggingface',
        extracted_items: extractedItems,
        extraction_timestamp: new Date().toISOString(),
        total_items_extracted: extractedItems.length
      };
      
      await wardrobePhotoService.addPhoto(userId, originalImageUrl, extractedTags);
      
      
    } catch (error) {
      console.error('❌ Error storing extracted items:', error);
      throw error;
    }
  }
}

