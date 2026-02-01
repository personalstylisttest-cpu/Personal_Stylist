// Main Outfit Extraction Service combining GPT Vision + SAM
import { GPTVisionService, ClothingAnalysis } from './gptVisionService';
import { SAMService, ExtractedImage, SAMSegmentationResult } from './samService';
import { wardrobePhotoService } from './database';

export interface OutfitExtractionResult {
  success: boolean;
  extracted_images: ExtractedImage[];
  gpt_analysis: ClothingAnalysis;
  sam_result: SAMSegmentationResult;
  total_processing_time: number;
  error?: string;
}

export interface OutfitExtractionProgress {
  stage: 'analyzing' | 'segmenting' | 'storing' | 'complete' | 'error';
  progress: number; // 0-100
  message: string;
  current_item?: string;
}

export class OutfitExtractionService {
  /**
   * Extract outfit from uploaded image using GPT Vision + SAM
   */
  static async extractOutfit(
    userId: string,
    imageUrl: string,
    onProgress?: (progress: OutfitExtractionProgress) => void
  ): Promise<OutfitExtractionResult> {
    const startTime = Date.now();
    
    try {
      
      // Stage 1: GPT Vision Analysis
      onProgress?.({
        stage: 'analyzing',
        progress: 20,
        message: 'AI is analyzing your outfit...'
      });
      
      const gptAnalysis = await GPTVisionService.analyzeClothing(imageUrl);
      
      if (!GPTVisionService.validateAnalysis(gptAnalysis)) {
        throw new Error('GPT Vision analysis failed to identify clothing items');
      }
      
      
      // Stage 2: SAM Segmentation
      onProgress?.({
        stage: 'segmenting',
        progress: 50,
        message: `Extracting ${gptAnalysis.items.length} clothing items...`
      });
      
      const samResult = await SAMService.segmentClothing(imageUrl, gptAnalysis.items);
      
      if (!samResult.success) {
        console.warn('SAM segmentation failed, trying bounding box approach');
        
        // Fallback to bounding box segmentation
        const fallbackResult = await SAMService.segmentWithBoundingBoxes(imageUrl, gptAnalysis.items);
        if (fallbackResult.success) {
          samResult.extracted_images = fallbackResult.extracted_images;
          samResult.success = true;
        }
      }
      
      
      // Stage 3: Store Results
      onProgress?.({
        stage: 'storing',
        progress: 80,
        message: 'Saving extracted outfit to your wardrobe...'
      });
      
      const storageSuccess = await this.storeExtractedOutfit(
        userId,
        imageUrl,
        gptAnalysis,
        samResult.extracted_images
      );
      
      if (!storageSuccess) {
        throw new Error('Failed to store extracted outfit');
      }
      
      // Stage 4: Complete
      onProgress?.({
        stage: 'complete',
        progress: 100,
        message: 'Outfit extraction completed successfully!'
      });
      
      const result: OutfitExtractionResult = {
        success: true,
        extracted_images: samResult.extracted_images,
        gpt_analysis: gptAnalysis,
        sam_result: samResult,
        total_processing_time: Date.now() - startTime
      };
      
      return result;
      
    } catch (error) {
      console.error('❌ Outfit Extraction: Failed:', error);
      
      onProgress?.({
        stage: 'error',
        progress: 0,
        message: 'Outfit extraction failed. Please try again.'
      });
      
      return {
        success: false,
        extracted_images: [],
        gpt_analysis: {
          items: [],
          overall_confidence: 0,
          analysis_summary: 'Analysis failed',
          processing_time: 0
        },
        sam_result: {
          success: false,
          extracted_images: [],
          processing_time: 0,
          error: error instanceof Error ? error.message : 'Unknown error'
        },
        total_processing_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Store extracted outfit in database
   */
  private static async storeExtractedOutfit(
    userId: string,
    originalImageUrl: string,
    gptAnalysis: ClothingAnalysis,
    extractedImages: ExtractedImage[]
  ): Promise<boolean> {
    try {
      
      // Prepare extracted tags data
      const extractedTags = {
        gpt_analysis: gptAnalysis,
        extracted_items: extractedImages.map(img => ({
          item: img.item,
          category: img.category,
          color: img.color,
          confidence: img.confidence,
          image_url: img.image_url,
          bounding_box: img.bounding_box
        })),
        extraction_timestamp: new Date().toISOString(),
        total_items_extracted: extractedImages.length
      };
      
      // Store in user_wardrobe_photos table
      const success = await wardrobePhotoService.addPhoto(
        userId,
        originalImageUrl,
        extractedTags
      );
      
      if (success) {
        
        // Also store individual extracted images (if you have a separate table)
        await this.storeIndividualExtractedImages(userId, extractedImages);
        
        return true;
      } else {
        console.error('❌ Failed to store extracted outfit');
        return false;
      }
      
    } catch (error) {
      console.error('❌ Error storing extracted outfit:', error);
      return false;
    }
  }

  /**
   * Store individual extracted images (optional - for detailed tracking)
   */
  private static async storeIndividualExtractedImages(
    userId: string,
    extractedImages: ExtractedImage[]
  ): Promise<void> {
    try {
      // This could store each extracted item in a separate table
      // For now, we'll just log the extracted images
        item: img.item,
        category: img.category,
        color: img.color,
        confidence: img.confidence
      })));
      
      // TODO: Implement individual image storage if needed
      // await wardrobeService.addExtractedItems(userId, extractedImages);
      
    } catch (error) {
      console.error('Error storing individual extracted images:', error);
    }
  }

  /**
   * Batch process multiple images
   */
  static async extractOutfitsFromBatch(
    userId: string,
    imageUrls: string[],
    onProgress?: (progress: OutfitExtractionProgress) => void
  ): Promise<OutfitExtractionResult[]> {
    const results: OutfitExtractionResult[] = [];
    
    for (let i = 0; i < imageUrls.length; i++) {
      const imageUrl = imageUrls[i];
      
      onProgress?.({
        stage: 'analyzing',
        progress: (i / imageUrls.length) * 100,
        message: `Processing image ${i + 1} of ${imageUrls.length}...`
      });
      
      const result = await this.extractOutfit(userId, imageUrl);
      results.push(result);
      
      // Small delay between requests to avoid rate limiting
      if (i < imageUrls.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    onProgress?.({
      stage: 'complete',
      progress: 100,
      message: `Completed processing ${imageUrls.length} images!`
    });
    
    return results;
  }

  /**
   * Get extraction statistics for a user
   */
  static async getExtractionStats(userId: string): Promise<{
    total_extractions: number;
    successful_extractions: number;
    failed_extractions: number;
    average_processing_time: number;
    last_extraction_date?: string;
  }> {
    try {
      // This would query your database for extraction statistics
      // For now, return placeholder data
      return {
        total_extractions: 0,
        successful_extractions: 0,
        failed_extractions: 0,
        average_processing_time: 0
      };
    } catch (error) {
      console.error('Error getting extraction stats:', error);
      return {
        total_extractions: 0,
        successful_extractions: 0,
        failed_extractions: 0,
        average_processing_time: 0
      };
    }
  }

  /**
   * Retry failed extraction
   */
  static async retryExtraction(
    userId: string,
    imageUrl: string,
    onProgress?: (progress: OutfitExtractionProgress) => void
  ): Promise<OutfitExtractionResult> {
    
    // Add a small delay before retry
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    return this.extractOutfit(userId, imageUrl, onProgress);
  }
}


