// GPT Wardrobe Service for personalized recommendations using Assistants API
import { UserProfile, ClothingItem } from '@/types';
import { openAIAssistantsService } from './openAIAssistantsService';
import { OpenAIFileService } from './openAIFileService';
import { CapsuleWardrobeService, CapsuleAnalysis } from './capsuleWardrobe';
import { clothingService } from './database';

export interface WardrobeRecommendation {
  id: string;
  reason: string;
  source: 'capsule_completion' | 'wardrobe_enhancement' | 'capsule_building';
  priority: 'high' | 'medium' | 'low';
  item?: ClothingItem; // Include full item details
}

export interface WardrobeRecommendationResult {
  success: boolean;
  recommendations: WardrobeRecommendation[];
  capsuleAnalysis: CapsuleAnalysis;
  message: string;
}

export class GptWardrobeService {
  /**
   * Analyze an uploaded outfit for Glow Up: score, improvement, and wardrobe suggestions
   * @param userProfile - User profile data
   * @param wardrobeItems - User's wardrobe
   * @param outfitImageUrl - URL or base64 of uploaded outfit image
   * @returns GlowUpResult
   */
      // Pass wardrobeItems as-is (array of wardrobe photo objects)
    static async analyzeGlowUpOutfit(
      userProfile: UserProfile,
      wardrobeItems: any[],
      outfitImageUrl: string
    ): Promise<{
      success: boolean;
      score: number;
      improvement: string;
      suggestedItemIds: string[];
      message: string;
    }> {
      try {
        // Compose prompt for OpenAI
        const prompt = `You are a fashion stylist. Analyze the uploaded outfit image and:
  1. Score the outfit out of 100 (higher is better).
  2. Give a short message on how to improve the outfit.
  3. From the provided wardrobe, suggest better alternatives for top, bottom, or shoe (if any), responding ONLY with the IDs of items to change (array of IDs, max 3).
  Return a JSON object: { score, improvement, suggestedItemIds }.`;
        // Pass wardrobeItems as-is (array of wardrobe photo objects)
        const result = await openAIAssistantsService.analyzeGlowUpOutfit({
          prompt,
          outfitImageUrl,
          wardrobe: wardrobeItems,
          userProfile,
        });
        // Parse response
        if (result && typeof result.score === 'number') {
          return {
            success: true,
            score: result.score,
            improvement: result.improvement || '',
            suggestedItemIds: Array.isArray(result.suggestedItemIds) ? result.suggestedItemIds : [],
            message: 'Glow Up analysis complete',
          };
        } else {
          return {
            success: false,
            score: 0,
            improvement: '',
            suggestedItemIds: [],
            message: 'Failed to parse Glow Up result',
          };
        }
      } catch (error) {
        console.error('❌ Glow Up analysis error:', error);
        return {
          success: false,
          score: 0,
          improvement: '',
          suggestedItemIds: [],
          message: 'Error during Glow Up analysis',
        };
      }
    }

}
