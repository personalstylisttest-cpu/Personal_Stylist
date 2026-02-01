import { UserProfile, ClothingItem, FeedbackEvent } from '@/types';
import { clothingService } from '@/services/database';
import { rankWithGpt } from '@/services/gptRecommender';
import { GptWardrobeService } from '@/services/gptWardrobeService';
import { uploadStatsService } from '@/services/uploadStatsService';
import { openAIAssistantsService } from '@/services/openAIAssistantsService';

/**
 * Main ML Service that orchestrates all ML components
 * This is the primary interface for the app to interact with ML functionality
 */
export class MLService {
  /**
   * Get top 3 style recommendations for Home Screen
   */
  static async getTopStyles(userProfile: UserProfile) {
    // Simple placeholder: return preferred styles
    return { success: true, data: userProfile.preferredStyles.slice(0, 3), message: 'Using preferred styles' };
  }

  /**
   * Get personalized wardrobe recommendations (top 10 items)
   */
  static async getWardrobeRecommendations(userProfile: UserProfile, userFeedback: FeedbackEvent[], wardrobeItems: string[], limit: number = 10) {
    try {
      // Get user's upload count to calculate items to show
      const userId = userProfile.id as any;
      const { uploadCount, itemsToShow } = await uploadStatsService.getItemsToShow(userId);

      // Use the calculated limit from upload stats, ignore the passed limit parameter
      const finalLimit = itemsToShow;

      // Get wardrobe items from database
      const allItems = await clothingService.getClothingItems(300);
      const wardrobe = allItems.filter(item => wardrobeItems.includes(item.id));

      // Get GPT-powered wardrobe recommendations (returns a plain object with categories)
      const recommendationsByCategory = await openAIAssistantsService.getWardrobeRecommendationsCSV(userProfile, wardrobe, 'vs_694c622c32848191bb63542060b7a1aa');
      const expectedCategories = [
        "Finish Your Basics",
        "Matches What You Own",
        "Upgrade Existing Items",
        "Seasonal Picks",
        "For Special Moments",
        "Explore New Styles"
      ];

      // Always ensure 5 full item objects for every category
      const groupedRecommendations: Record<string, any[]> = {};
      const usedIds: Set<string> = new Set();
      for (const category of expectedCategories) {
        let recs = (recommendationsByCategory && recommendationsByCategory[category]) ? recommendationsByCategory[category] : [];
        // Fill or repeat to ensure 5 IDs
        if (recs.length < 5) {
          if (recs.length > 0) {
            while (recs.length < 5) recs.push(recs[recs.length % recs.length]);
          } else {
            // Fallback: pick 5 unique wardrobe items not already used
            const fallbackIds = allItems
              .filter(i => !wardrobeItems.includes(i.id) && !usedIds.has(i.id))
              .slice(0, 5)
              .map(i => i.id);
            recs = fallbackIds;
          }
        } else if (recs.length > 5) {
          recs = recs.slice(0, 5);
        }
        // Map IDs to full item objects
        const items = recs.map((id: string) => {
          const item = allItems.find(i => i.id === id);
          if (item) usedIds.add(item.id);
          return item || { id, name: 'Unnamed Item', image_url: '', fallback: true };
        });
        groupedRecommendations[category] = items;
      }
      return {
        success: true,
        data: {
          recommendations: groupedRecommendations,
          totalItems: Object.values(groupedRecommendations).flat().length,
          userProfile,
          generatedAt: new Date(),
          capsuleAnalysis: null,
          uploadCount,
          itemsToShow: finalLimit,
        },
        message: 'Recommendations generated from CSV',
      };
    } catch (error) {
      console.error('Error getting wardrobe recommendations:', error);
      return {
        success: false,
        data: {
          recommendations: {},
          totalItems: 0,
          userProfile,
          generatedAt: new Date(),
          uploadCount: 0,
          itemsToShow: 0,
        },
        message: 'Failed to generate wardrobe recommendations'
      };
    }
  }
// Removed duplicate/old fallback and return blocks. Only the new, correct implementation remains above.

  /**
   * Get optimized search results for Shop Screen
   */
  static async getOptimizedSearchResults(query: string, userProfile: UserProfile, allItems: ClothingItem[], limit: number = 20) {
    try {
      const all = allItems?.length ? allItems : await clothingService.getClothingItems(300);
      const candidates = all.filter(i => i.gender === userProfile.gender);
      const ranked = await rankWithGpt({ profile: userProfile, wardrobe: [], candidates, goal: 'shop_search' });
      const results: any[] = [];
      for (const r of ranked.slice(0, limit)) {
        const item = all.find(i => i.id === r.id);
        if (item) results.push({ ...item, reason: r.reason });
      }
      return { success: true, data: { results, query, totalMatches: results.length, personalizationApplied: true }, message: `Found ${results.length} results` };
    } catch (error) {
      console.error('Error optimizing search:', error);
      return { success: false, data: { results: [], query, totalMatches: 0, personalizationApplied: false }, message: 'Failed to optimize search results' };
    }
  }

  /**
   * Get occasion-specific recommendations
   */
  static async getOccasionRecommendations(userProfile: UserProfile, occasion: string, userFeedback: FeedbackEvent[], wardrobeItems: string[], limit: number = 5) {
    // For now, same as search but with occasion filter implicit in prompt
    return this.getWardrobeRecommendations(userProfile, userFeedback, wardrobeItems, limit);
  }

  /**
   * Get similar items to a specific item
   */
  static async getSimilarItems(
    targetItem: ClothingItem,
    userProfile: UserProfile,
    limit: number = 5
  ) {
    try {
      const all = await clothingService.getClothingItems(300);
      const others = all.filter(i => i.id !== targetItem.id && i.gender === userProfile.gender);
      const scored = others.map(i => {
        let score = 0;
        if (i.category === targetItem.category) score += 1;
        if (i.style === targetItem.style) score += 0.8;
        if (i.brand === targetItem.brand) score += 0.4;
        if (i.color === targetItem.color) score += 0.2;
        const priceDiff = Math.abs(i.price - targetItem.price) / Math.max(1, targetItem.price);
        score += Math.max(0, 1 - priceDiff);
        return { item: i, score };
      }).sort((a,b) => b.score - a.score).slice(0, limit).map(s => s.item);
      return { success: true, data: scored, message: `Found ${scored.length} similar items` };
    } catch (error) { return { success: false, data: [], message: 'Failed to find similar items' }; }
  }

  /**
   * Get search suggestions based on user profile
   */
  static getSearchSuggestions(userProfile: UserProfile) {
    const basics = ['white shirt', 'blue jeans', 'black t-shirt', 'navy chinos'];
    return { success: true, data: basics, message: 'Basic suggestions' };
  }

  /**
   * Get trending searches
   */
  static getTrendingSearches() { return { success: true, data: ['office shirts', 'summer tees', 'wedding kurta'], message: 'Trending' }; }

  /**
   * Analyze search query intent
   */
  static analyzeSearchIntent(query: string) {
    const q = (query || '').toLowerCase();
    const intent = q.includes('wedding') ? 'occasion_wedding' : q.includes('office') ? 'occasion_office' : 'browse';
    return { success: true, data: { intent, confidence: 0.6, extractedTerms: q.split(/\s+/).slice(0,5) }, message: 'Heuristic intent' };
  }

  /**
   * Get comprehensive ML insights for a user
   */
  static async getUserInsights(userProfile: UserProfile, userFeedback: FeedbackEvent[]) {
    const insights = {
      topStyles: userProfile.preferredStyles.slice(0,3),
      searchSuggestions: ['white shirt','blue jeans','black t-shirt','navy chinos'],
      trendingSearches: ['office shirts','summer tees','wedding kurta'],
      stylePreferences: userProfile.preferredStyles,
      compatibilityScore: this.calculateOverallCompatibility(userProfile),
      lastUpdated: new Date(),
    };
    return { success: true, data: insights, message: 'Insights ready' };
  }

  /**
   * Calculate overall compatibility score for user profile
   */
  private static calculateOverallCompatibility(userProfile: UserProfile): number {
    let score = 0;
    let factors = 0;

    // Check if profile is complete
    if (userProfile.preferredStyles.length > 0) {
      score += 0.3;
      factors++;
    }

    if (userProfile.bodyType) {
      score += 0.2;
      factors++;
    }

    if (userProfile.skinShadeKey) {
      score += 0.2;
      factors++;
    }

    if (userProfile.budget.min > 0 && userProfile.budget.max > 0) {
      score += 0.15;
      factors++;
    }

    if (userProfile.climate) {
      score += 0.1;
      factors++;
    }

    if (userProfile.age > 0) {
      score += 0.05;
      factors++;
    }

    return factors > 0 ? score / factors : 0;
  }

  /**
   * Batch process multiple ML operations
   */
  static async batchProcess(
    operations: Array<{
      type: 'styles' | 'recommendations' | 'search' | 'insights';
      params: any;
    }>
  ) {
    const results = [];

    for (const operation of operations) {
      try {
        let result;
        switch (operation.type) {
          case 'styles':
            result = await this.getTopStyles(operation.params.userProfile);
            break;
          case 'recommendations':
            result = await this.getWardrobeRecommendations(
              operation.params.userProfile,
              operation.params.userFeedback,
              operation.params.wardrobeItems,
              operation.params.limit
            );
            break;
          case 'search':
            result = await this.getOptimizedSearchResults(
              operation.params.query,
              operation.params.userProfile,
              operation.params.allItems,
              operation.params.limit
            );
            break;
          case 'insights':
            result = await this.getUserInsights(
              operation.params.userProfile,
              operation.params.userFeedback
            );
            break;
          default:
            result = { success: false, data: null, message: 'Unknown operation type' };
        }
        results.push({ operation: operation.type, result });
      } catch (error) {
        results.push({
          operation: operation.type,
          result: { success: false, data: null, message: 'Operation failed' },
        });
      }
    }

    return {
      success: true,
      data: results,
      message: `Processed ${operations.length} operations`,
    };
  }
}


