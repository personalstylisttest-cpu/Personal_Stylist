// GPT Vision Service for clothing analysis and outfit identification
import { supabase } from '@/config/supabase';
import config from '@/config/envConfig';

export interface ClothingItem {
  item: string;
  description: string;
  confidence: number;
  bounding_box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  category: string;
  color: string;
  style?: string;
}

export interface ClothingAnalysis {
  items: ClothingItem[];
  overall_confidence: number;
  analysis_summary: string;
  processing_time: number;
}

export class GPTVisionService {
  private static readonly OPENAI_API_KEY = config.openaiApiKey;
  private static readonly OPENAI_BASE_URL = 'https://api.openai.com/v1';

  /**
   * Analyze clothing items in an uploaded image
   */
  static async analyzeClothing(imageUrl: string): Promise<ClothingAnalysis> {
    const startTime = Date.now();
    
    try {
      // Debug environment variables
      config.debugEnvVars();
      
      if (!this.OPENAI_API_KEY) {
        throw new Error('OpenAI API key not found. Please set OPENAI_API_KEY or EXPO_PUBLIC_OPENAI_API_KEY in your .env file.');
      }
      
      
      const prompt = `
Analyze this image and identify all clothing items worn by the person. Return a JSON response with the following structure:

{
  "items": [
    {
      "item": "specific clothing item name",
      "description": "detailed description for segmentation",
      "confidence": 0.95,
      "bounding_box": {
        "x": 100,
        "y": 50,
        "width": 200,
        "height": 300
      },
      "category": "shirt/jeans/dress/etc",
      "color": "primary color",
      "style": "casual/formal/etc"
    }
  ],
  "overall_confidence": 0.92,
  "analysis_summary": "Brief summary of what was found"
}

IMPORTANT REQUIREMENTS:
1. Only identify clothing items (shirts, pants, dresses, shoes, etc.)
2. Provide detailed descriptions that can be used for image segmentation
3. Include approximate bounding box coordinates
4. Be specific about colors and styles
5. Return valid JSON only, no additional text
6. Focus on items that are clearly visible and identifiable
7. Confidence should be between 0.0 and 1.0
`;

      const response = await fetch(`${this.OPENAI_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.OPENAI_API_KEY}`,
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
                    url: imageUrl,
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
        console.error('GPT Vision API Error:', response.status, errorText);
        throw new Error(`GPT Vision API failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices[0].message.content;
      
      
      // Parse JSON response
      let analysis: ClothingAnalysis;
      try {
        analysis = JSON.parse(content);
      } catch (parseError) {
        console.error('Failed to parse GPT Vision response:', parseError);
        
        // Fallback: create basic analysis
        analysis = {
          items: [
            {
              item: 'clothing item',
              description: 'clothing item in the image',
              confidence: 0.5,
              category: 'unknown',
              color: 'unknown'
            }
          ],
          overall_confidence: 0.5,
          analysis_summary: 'Basic analysis completed',
          processing_time: Date.now() - startTime
        };
      }

      analysis.processing_time = Date.now() - startTime;
      
      return analysis;
      
    } catch (error) {
      console.error('❌ GPT Vision: Analysis failed:', error);
      
      // Return fallback analysis
      return {
        items: [
          {
            item: 'unknown clothing',
            description: 'clothing item detected',
            confidence: 0.3,
            category: 'unknown',
            color: 'unknown'
          }
        ],
        overall_confidence: 0.3,
        analysis_summary: 'Analysis failed, using fallback',
        processing_time: Date.now() - startTime
      };
    }
  }

  /**
   * Validate if the analysis contains useful clothing items
   */
  static validateAnalysis(analysis: ClothingAnalysis): boolean {
    if (!analysis.items || analysis.items.length === 0) {
      return false;
    }

    // Check if we have at least one item with reasonable confidence
    const validItems = analysis.items.filter(item => 
      item.confidence > 0.5 && 
      item.item && 
      item.description &&
      item.category !== 'unknown'
    );

    return validItems.length > 0;
  }

  /**
   * Get segmentation prompts for SAM
   */
  static getSegmentationPrompts(analysis: ClothingAnalysis): string[] {
    return analysis.items
      .filter(item => item.confidence > 0.5)
      .map(item => `${item.item}: ${item.description}`)
      .slice(0, 5); // Limit to 5 items to avoid API limits
  }
}
