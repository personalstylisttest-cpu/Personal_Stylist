// SAM (Segment Anything Model) Service using Hugging Face Inference API
import { ClothingItem } from './gptVisionService';

export interface ExtractedImage {
  item: string;
  category: string;
  color: string;
  confidence: number;
  image_url: string;
  mask_url?: string;
  bounding_box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface SAMSegmentationResult {
  success: boolean;
  extracted_images: ExtractedImage[];
  processing_time: number;
  error?: string;
}

export class SAMService {
  private static readonly HF_API_KEY = 
    process.env.EXPO_PUBLIC_HUGGINGFACE_API_KEY || 
    process.env.HUGGINGFACE_API_KEY ||
    process.env.REACT_APP_HUGGINGFACE_API_KEY;
  private static readonly HF_BASE_URL = 'https://api-inference.huggingface.co/models';
  
  // Using SAM model from Hugging Face
  private static readonly SAM_MODEL = 'facebook/sam-vit-huge';

  /**
   * Segment clothing items from image using SAM
   */
  static async segmentClothing(
    imageUrl: string, 
    clothingItems: ClothingItem[]
  ): Promise<SAMSegmentationResult> {
    const startTime = Date.now();
    
    try {
      if (!this.HF_API_KEY) {
        throw new Error('Hugging Face API key not found. Please set HUGGINGFACE_API_KEY in your .env file.');
      }
      
      
      const extractedImages: ExtractedImage[] = [];
      
      // Process each clothing item
      for (const item of clothingItems) {
        if (item.confidence < 0.5) continue; // Skip low confidence items
        
        try {
          const extractedImage = await this.segmentSingleItem(imageUrl, item);
          if (extractedImage) {
            extractedImages.push(extractedImage);
          }
        } catch (itemError) {
          console.warn(`Failed to segment item ${item.item}:`, itemError);
          // Continue with other items
        }
      }
      
      const result: SAMSegmentationResult = {
        success: extractedImages.length > 0,
        extracted_images: extractedImages,
        processing_time: Date.now() - startTime
      };
      
      return result;
      
    } catch (error) {
      console.error('❌ SAM: Segmentation failed:', error);
      
      return {
        success: false,
        extracted_images: [],
        processing_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Segment a single clothing item
   */
  private static async segmentSingleItem(
    imageUrl: string, 
    item: ClothingItem
  ): Promise<ExtractedImage | null> {
    try {
      // Convert image URL to base64 for HF API
      const imageBase64 = await this.convertImageToBase64(imageUrl);
      
      // Prepare prompt for SAM
      const prompt = `${item.item} ${item.color} ${item.category}`;
      
      
      const response = await fetch(`${this.HF_BASE_URL}/${this.SAM_MODEL}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.HF_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: {
            image: imageBase64,
            prompt: prompt,
            threshold: 0.9
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('SAM API Error:', response.status, errorText);
        throw new Error(`SAM API failed: ${response.status}`);
      }

      const result = await response.json();
      
      // Process SAM result and create extracted image
      const extractedImage = await this.processSAMResult(result, item, imageUrl);
      
      return extractedImage;
      
    } catch (error) {
      console.error(`Failed to segment ${item.item}:`, error);
      return null;
    }
  }

  /**
   * Process SAM API result and create extracted image
   */
  private static async processSAMResult(
    samResult: any, 
    originalItem: ClothingItem,
    originalImageUrl: string
  ): Promise<ExtractedImage | null> {
    try {
      // SAM returns masks and bounding boxes
      // We need to extract the segmented region
      
      if (!samResult.masks || samResult.masks.length === 0) {
        console.warn('No masks returned from SAM');
        return null;
      }

      // Use the first (most confident) mask
      const mask = samResult.masks[0];
      const bbox = samResult.boxes?.[0] || originalItem.bounding_box || {
        x: 0, y: 0, width: 100, height: 100
      };

      // Create extracted image URL (this would be processed on your backend)
      const extractedImageUrl = await this.createExtractedImageUrl(
        originalImageUrl, 
        mask, 
        bbox
      );

      const extractedImage: ExtractedImage = {
        item: originalItem.item,
        category: originalItem.category,
        color: originalItem.color,
        confidence: originalItem.confidence,
        image_url: extractedImageUrl,
        mask_url: mask.url || undefined,
        bounding_box: bbox
      };

      return extractedImage;
      
    } catch (error) {
      console.error('Failed to process SAM result:', error);
      return null;
    }
  }

  /**
   * Convert image URL to base64
   */
  private static async convertImageToBase64(imageUrl: string): Promise<string> {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = reader.result as string;
          // Remove data URL prefix
          const base64Data = base64.split(',')[1];
          resolve(base64Data);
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
   * Create extracted image URL (placeholder - would be implemented on backend)
   */
  private static async createExtractedImageUrl(
    originalImageUrl: string,
    mask: any,
    bbox: any
  ): Promise<string> {
    // This is a placeholder implementation
    // In a real implementation, you would:
    // 1. Send the original image + mask to your backend
    // 2. Backend applies the mask to extract the clothing item
    // 3. Backend returns the URL of the extracted image
    
    // For now, return a placeholder URL
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(7);
    
    return `https://your-backend.com/extracted-images/${timestamp}-${randomId}.jpg`;
  }

  /**
   * Alternative: Use a simpler segmentation approach with bounding boxes
   */
  static async segmentWithBoundingBoxes(
    imageUrl: string,
    clothingItems: ClothingItem[]
  ): Promise<SAMSegmentationResult> {
    const startTime = Date.now();
    
    try {
      
      const extractedImages: ExtractedImage[] = [];
      
      for (const item of clothingItems) {
        if (!item.bounding_box || item.confidence < 0.5) continue;
        
        // Create extracted image using bounding box
        const extractedImageUrl = await this.createBoundingBoxImage(
          imageUrl, 
          item.bounding_box
        );
        
        const extractedImage: ExtractedImage = {
          item: item.item,
          category: item.category,
          color: item.color,
          confidence: item.confidence,
          image_url: extractedImageUrl,
          bounding_box: item.bounding_box
        };
        
        extractedImages.push(extractedImage);
      }
      
      return {
        success: extractedImages.length > 0,
        extracted_images: extractedImages,
        processing_time: Date.now() - startTime
      };
      
    } catch (error) {
      console.error('❌ SAM: Bounding box segmentation failed:', error);
      
      return {
        success: false,
        extracted_images: [],
        processing_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Create extracted image using bounding box (placeholder)
   */
  private static async createBoundingBoxImage(
    imageUrl: string,
    bbox: any
  ): Promise<string> {
    // Placeholder implementation
    // In reality, you would crop the image using the bounding box
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(7);
    
    return `https://your-backend.com/cropped-images/${timestamp}-${randomId}.jpg`;
  }
}
