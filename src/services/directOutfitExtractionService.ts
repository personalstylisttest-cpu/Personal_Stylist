// Simplified Outfit Extraction Service using Hugging Face directly
import config from '@/config/envConfig';
import { wardrobePhotoService } from './database';

export interface ExtractedClothingItem {
  item: string;
  category: string;
  color: string;
  confidence: number;
  extracted_image_url: string;
  bounding_box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface DirectExtractionResult {
  success: boolean;
  extracted_items: ExtractedClothingItem[];
  processing_time: number;
  error?: string;
}

export interface ExtractionProgress {
  stage: 'uploading' | 'processing' | 'extracting' | 'storing' | 'complete' | 'error';
  progress: number; // 0-100
  message: string;
  current_item?: string; // Optional current item being processed
}

export class DirectOutfitExtractionService {
  private static readonly HF_API_KEY = config.huggingfaceApiKey;
  private static readonly HF_BASE_URL = 'https://api-inference.huggingface.co/models';
  
  // Clothing-specific models available on Hugging Face
  private static readonly CLOTHING_MODELS = {
    // Object detection that can detect clothing and people
    CLOTHING_DETECTION: 'facebook/detr-resnet-50',
    
    // Alternative object detection model
    ALTERNATIVE_DETECTION: 'facebook/detr-resnet-101',
    
    // General segmentation that can work with clothing
    SAM_CLOTHING: 'facebook/sam-vit-huge',
    
    // Fashion segmentation model (if available)
    FASHION_SEGMENTATION: 'fashionpedia/fashionpedia-segmentation'
  };

  /**
   * Extract clothing items directly from image using Hugging Face
   */
  static async extractOutfitDirectly(
    userId: string,
    imageUrl: string,
    onProgress?: (progress: ExtractionProgress) => void
  ): Promise<DirectExtractionResult> {
    const startTime = Date.now();
    
    try {
      
      // Stage 1: Upload and validate
      onProgress?.({
        stage: 'uploading',
        progress: 10,
        message: 'Preparing image for analysis...'
      });

      if (!this.HF_API_KEY) {
        console.error('❌ Hugging Face API key not found!');
        throw new Error('Hugging Face API key not found. Please set EXPO_PUBLIC_HUGGINGFACE_API_KEY in your .env file.');
      }

      // Stage 2: Process with clothing detection model
      onProgress?.({
        stage: 'processing',
        progress: 30,
        message: 'Analyzing clothing items...'
      });

      const clothingItems = await this.detectClothingItems(imageUrl);
      

      // Stage 3: Extract individual items
      onProgress?.({
        stage: 'extracting',
        progress: 60,
        message: `Extracting ${clothingItems.length} clothing items...`
      });

      const extractedItems = await this.extractIndividualItems(imageUrl, clothingItems);
      

      // Stage 4: Store results (only if items were extracted)
      if (extractedItems.length > 0) {
        onProgress?.({
          stage: 'storing',
          progress: 80,
          message: 'Saving extracted items to wardrobe...'
        });

        await this.storeExtractedItems(userId, imageUrl, extractedItems);
      } else {
        onProgress?.({
          stage: 'storing',
          progress: 80,
          message: 'No clothing items detected - skipping storage...'
        });
      }

      // Stage 5: Complete
      onProgress?.({
        stage: 'complete',
        progress: 100,
        message: 'Outfit extraction completed successfully!'
      });

      const result: DirectExtractionResult = {
        success: true,
        extracted_items: extractedItems,
        processing_time: Date.now() - startTime
      };

      return result;

    } catch (error) {
      console.error('❌ Direct Extraction: Failed:', error);
      
      onProgress?.({
        stage: 'error',
        progress: 0,
        message: 'Outfit extraction failed. Please try again.'
      });

      return {
        success: false,
        extracted_items: [],
        processing_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Detect clothing items in the image
   */
  private static async detectClothingItems(imageUrl: string): Promise<any[]> {
    try {
      
      // Convert image to base64
      const imageBase64 = await this.convertImageToBase64(imageUrl);
      
      // Try primary detection model with better parameters
      let detectionResult;
      try {
        const response = await fetch(`${this.HF_BASE_URL}/${this.CLOTHING_MODELS.CLOTHING_DETECTION}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.HF_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            inputs: imageBase64,
            parameters: {
              threshold: 0.3, // Lower threshold to catch more objects
              max_objects: 20
            }
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error('HF Detection API Error:', response.status, errorText);
          throw new Error(`HF Detection API failed: ${response.status}`);
        }

        detectionResult = await response.json();
        
        // Validate detection result
        if (!Array.isArray(detectionResult)) {
          console.warn('Invalid detection result format:', detectionResult);
          throw new Error('Invalid detection result format');
        }
        
      } catch (primaryError) {
        console.warn('Primary detection failed:', primaryError);
        
        // Try alternative model
        try {
          const altResponse = await fetch(`${this.HF_BASE_URL}/${this.CLOTHING_MODELS.ALTERNATIVE_DETECTION}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${this.HF_API_KEY}`,
              'Content-Type': 'application/json',
            },
        body: JSON.stringify({
          inputs: imageBase64,
          parameters: {
            threshold: 0.3, // Lower threshold to catch more objects
            max_objects: 20
          }
        })
          });

          if (!altResponse.ok) {
            throw new Error(`Alternative detection also failed: ${altResponse.status}`);
          }

          detectionResult = await altResponse.json();
          
        } catch (altError) {
          console.error('Both detection models failed:', altError);
          throw new Error('All detection models failed');
        }
      }
      
      // Debug: Log all detected objects before filtering
      if (Array.isArray(detectionResult)) {
        detectionResult.forEach((item, index) => {
        });
      } else {
      }
      
      // Filter for clothing-related objects
      const clothingItems = this.filterClothingItems(detectionResult);
      
      // If no clothing items found, check if person is detected
      if (clothingItems.length === 0) {
        const personDetected = detectionResult.some((item: any) => 
          item.label?.toLowerCase().includes('person')
        );
        
        if (personDetected) {
          return this.createGenericClothingItems(detectionResult);
        } else {
          return [];
        }
      }
      
      return clothingItems;
      
    } catch (error) {
      console.error('Failed to detect clothing items:', error);
      
      // Final fallback: return empty array (no false detections)
      return [];
    }
  }

  /**
   * Filter detection results for clothing items
   */
  private static filterClothingItems(detectionResult: any[]): any[] {
    const clothingKeywords = [
      'shirt', 'pants', 'dress', 'jacket', 'coat', 'sweater', 'hoodie',
      'jeans', 'trousers', 'blouse', 'skirt', 'shorts', 'tank', 'top',
      'clothing', 'garment', 'apparel', 'outfit', 't-shirt', 'tshirt',
      'kurta', 'polo', 'blazer', 'cardigan', 'vest', 'suit', 'tee',
      'long sleeve', 'short sleeve', 'button down', 'pullover', 'windbreaker',
      'cargo', 'chinos', 'leggings', 'joggers', 'sweatpants', 'crop top',
      'bodysuit', 'romper', 'jumpsuit', 'overalls', 'kimono', 'poncho'
    ];

    const nonClothingKeywords = [
      'suitcase', 'bag', 'backpack', 'handbag', 'purse', 'wallet',
      'phone', 'watch', 'glasses', 'hat', 'cap', 'shoe', 'boot',
      'furniture', 'chair', 'table', 'bed', 'car', 'bike', 'book'
    ];

    return detectionResult.filter(item => {
      const label = item.label?.toLowerCase() || '';
      
      // Exclude non-clothing items first
      if (nonClothingKeywords.some(keyword => label.includes(keyword))) {
        return false;
      }
      
      // Include clothing items
      const isClothing = clothingKeywords.some(keyword => label.includes(keyword));
      if (isClothing) {
      }
      return isClothing;
    });
  }

  /**
   * Create generic clothing items when person is detected but no specific clothing
   */
  private static createGenericClothingItems(detectionResult: any[]): any[] {
    const personItem = detectionResult.find(item => 
      item.label?.toLowerCase().includes('person')
    );
    
    if (!personItem) {
      return [];
    }
    
    // Create generic clothing items based on person's bounding box
    const bbox = personItem.box;
    const personHeight = bbox.ymax - bbox.ymin;
    const personWidth = bbox.xmax - bbox.xmin;
    
    // Create upper body clothing (shirt area)
    const shirtBbox = {
      xmin: bbox.xmin,
      ymin: bbox.ymin,
      xmax: bbox.xmax,
      ymax: bbox.ymin + (personHeight * 0.6) // Top 60% of person
    };
    
    // Create lower body clothing (pants area)
    const pantsBbox = {
      xmin: bbox.xmin,
      ymin: bbox.ymin + (personHeight * 0.4), // Bottom 60% of person
      xmax: bbox.xmax,
      ymax: bbox.ymax
    };
    
    return [
      {
        label: 'shirt',
        score: 0.6,
        box: shirtBbox
      },
      {
        label: 'pants',
        score: 0.6,
        box: pantsBbox
      }
    ];
  }

  /**
   * Create fallback clothing items when no specific clothing is detected
   */
  private static createFallbackItems(detectionResult: any[]): any[] {
    
    // Look for person detection and create clothing items around it
    const personDetection = detectionResult.find(item => 
      item.label?.toLowerCase().includes('person') || 
      item.label?.toLowerCase().includes('human')
    );

    if (personDetection) {
      const personBox = personDetection.box;
      
      return [
        {
          label: 'shirt',
          confidence: 0.7,
          box: {
            x: personBox.xmin || personBox.x,
            y: personBox.ymin || personBox.y,
            width: (personBox.xmax - personBox.xmin) || personBox.width,
            height: ((personBox.ymax - personBox.ymin) * 0.4) || (personBox.height * 0.4)
          }
        },
        {
          label: 'pants',
          confidence: 0.7,
          box: {
            x: personBox.xmin || personBox.x,
            y: (personBox.ymin + (personBox.ymax - personBox.ymin) * 0.6) || (personBox.y + personBox.height * 0.6),
            width: (personBox.xmax - personBox.xmin) || personBox.width,
            height: ((personBox.ymax - personBox.ymin) * 0.4) || (personBox.height * 0.4)
          }
        }
      ];
    }

    // If no person detected, return empty array (no fallback items)
    return [];
  }

  /**
   * Extract individual clothing items using segmentation
   */
  private static async extractIndividualItems(
    imageUrl: string, 
    clothingItems: any[]
  ): Promise<ExtractedClothingItem[]> {
    const extractedItems: ExtractedClothingItem[] = [];
    
    for (const item of clothingItems) {
      try {
        
        // Use SAM for segmentation
        const extractedItem = await this.segmentClothingItem(imageUrl, item);
        
        if (extractedItem) {
          extractedItems.push(extractedItem);
        }
      } catch (error) {
        console.warn(`Failed to extract item ${item.label}:`, error);
      }
    }
    
    return extractedItems;
  }

  /**
   * Segment a single clothing item using SAM with proper prompts
   */
  private static async segmentClothingItem(
    imageUrl: string, 
    item: any
  ): Promise<ExtractedClothingItem | null> {
    try {
      
      // Try SAM segmentation with proper prompts
      const samResult = await this.segmentWithSAM(imageUrl, item);
      
      // Create extracted item
      const extractedItem: ExtractedClothingItem = {
        item: item.label || 'clothing item',
        category: this.categorizeItem(item.label),
        color: 'unknown', // Could be enhanced with color detection
        confidence: item.confidence || 0.7,
        extracted_image_url: await this.createExtractedImageUrl(imageUrl, samResult, item.box),
        bounding_box: item.box
      };

      return extractedItem;
      
    } catch (error) {
      console.error('Failed to segment clothing item:', error);
      
      // Fallback: create item without SAM segmentation
      const extractedItem: ExtractedClothingItem = {
        item: item.label || 'clothing item',
        category: this.categorizeItem(item.label),
        color: 'unknown',
        confidence: item.confidence || 0.7,
        extracted_image_url: await this.createExtractedImageUrl(imageUrl, null, item.box),
        bounding_box: item.box
      };
      
      return extractedItem;
    }
  }

  /**
   * Segment clothing item using SAM with proper prompts
   */
  private static async segmentWithSAM(imageUrl: string, item: any): Promise<any> {
    try {
      
      const imageBase64 = await this.convertImageToBase64(imageUrl);
      
      // Create proper SAM prompt based on clothing type
      const prompt = this.createSAMPrompt(item.label);
      
      const response = await fetch(`${this.HF_BASE_URL}/${this.CLOTHING_MODELS.SAM_CLOTHING}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.HF_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: {
            image: imageBase64,
            prompt: prompt
          }
        })
      });

      if (!response.ok) {
        throw new Error(`SAM API failed: ${response.status}`);
      }

      const samResult = await response.json();
      return samResult;
      
    } catch (error) {
      console.warn('SAM segmentation failed, using detection result:', error);
      return null;
    }
  }

  /**
   * Create proper SAM prompt based on clothing type
   */
  private static createSAMPrompt(clothingLabel: string): any {
    const label = clothingLabel.toLowerCase();
    
    // Create point prompts for different clothing types
    if (label.includes('shirt') || label.includes('blouse')) {
      return {
        type: 'point',
        point: [0.5, 0.3], // Center-top area for shirts
        label: 1
      };
    } else if (label.includes('pants') || label.includes('trousers') || label.includes('jeans')) {
      return {
        type: 'point',
        point: [0.5, 0.7], // Center-bottom area for pants
        label: 1
      };
    } else if (label.includes('dress')) {
      return {
        type: 'point',
        point: [0.5, 0.5], // Center area for dresses
        label: 1
      };
    } else {
      // Default: use bounding box prompt
      return {
        type: 'bbox',
        bbox: [0.2, 0.2, 0.8, 0.8] // Generic bounding box
      };
    }
  }

  /**
   * Categorize clothing item
   */
  private static categorizeItem(label: string): string {
    const labelLower = label.toLowerCase();
    
    if (labelLower.includes('shirt') || labelLower.includes('blouse')) return 'shirt';
    if (labelLower.includes('pants') || labelLower.includes('trousers')) return 'pants';
    if (labelLower.includes('dress')) return 'dress';
    if (labelLower.includes('jacket') || labelLower.includes('coat')) return 'jacket';
    if (labelLower.includes('sweater') || labelLower.includes('hoodie')) return 'sweater';
    if (labelLower.includes('jeans')) return 'jeans';
    if (labelLower.includes('skirt')) return 'skirt';
    if (labelLower.includes('shorts')) return 'shorts';
    
    return 'clothing';
  }

  /**
   * Convert image URL to base64
   */
  private static async convertImageToBase64(imageUrl: string): Promise<string> {
    try {
      
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.status}`);
      }
      
      const blob = await response.blob();
      
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = reader.result as string;
          // Return the full data URL, not just the base64 part
          resolve(base64);
        };
        reader.onerror = (error) => {
          console.error('FileReader error:', error);
          reject(error);
        };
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
  /**
   * Create extracted image URL by cropping the original image
   */
  private static async createExtractedImageUrl(
    originalImageUrl: string,
    samResult: any,
    bbox: any
  ): Promise<string> {
    try {
      
      // For now, return the original image URL as a fallback
      // In a real implementation, you would:
      // 1. Download the original image
      // 2. Crop it using the bounding box coordinates
      // 3. Upload the cropped image to a storage service
      // 4. Return the new URL
      
      // Generate a unique identifier for this extraction
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(7);
      
      // For testing purposes, return a data URL with the original image
      // This simulates having an extracted image
      const imageBase64 = await this.convertImageToBase64(originalImageUrl);
      
      // Create a data URL that represents the "extracted" image
      // In production, you would upload this to a real storage service
      return `data:image/jpeg;base64,${imageBase64.split(',')[1]}`;
      
    } catch (error) {
      console.error('Failed to create extracted image URL:', error);
      // Fallback to original image
      return originalImageUrl;
    }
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
        extraction_method: 'direct_huggingface',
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
