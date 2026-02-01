// Capsule Wardrobe Service with GPT fuzzy matching
import { UserProfile, ClothingItem } from '@/types';
import { gptChat } from './gptClient';

export interface CapsuleRequirement {
  category: string;
  description: string;
  count: number;
}

export interface CapsuleAnalysis {
  status: 'empty' | 'incomplete' | 'complete';
  completedItems: Array<{
    requirement: CapsuleRequirement;
    matchedItems: ClothingItem[];
    matchCount: number;
  }>;
  missingItems: CapsuleRequirement[];
  completionPercentage: number;
  totalRequired: number;
  totalCompleted: number;
}

export class CapsuleWardrobeService {
  private static readonly CAPSULE_REQUIREMENTS: CapsuleRequirement[] = [
    // Tops (5 items)
    { category: 'tops', description: 'White shirt', count: 1 },
    { category: 'tops', description: 'Dark shirt', count: 1 },
    { category: 'tops', description: 'Black t-shirt', count: 1 },
    { category: 'tops', description: 'Light t-shirt', count: 1 },
    { category: 'tops', description: 'Kurta', count: 1 },
    
    // Bottoms (3 items)
    { category: 'bottoms', description: 'Dark blue jeans', count: 1 },
    { category: 'bottoms', description: 'Chinos', count: 1 },
    { category: 'bottoms', description: 'Pyjama or cotton trousers', count: 1 },
    
    // Footwear (2 pairs)
    { category: 'footwear', description: 'White or dark sneakers', count: 1 },
    { category: 'footwear', description: 'Black formal shoes or sandals', count: 1 },
    
    // Jackets (2 items)
    { category: 'jackets', description: 'Light denim jacket or overshirt', count: 1 },
    { category: 'jackets', description: 'Normal or zip-up hoodie', count: 1 },
  ];

  /**
   * Analyze user's wardrobe against capsule requirements using GPT
   */
  static async analyzeWardrobe(
    userProfile: UserProfile,
    wardrobeItems: ClothingItem[]
  ): Promise<CapsuleAnalysis> {
    try {
      if (wardrobeItems.length === 0) {
        return {
          status: 'empty',
          completedItems: [],
          missingItems: this.CAPSULE_REQUIREMENTS,
          completionPercentage: 0,
          totalRequired: this.CAPSULE_REQUIREMENTS.length,
          totalCompleted: 0,
        };
      }

      const systemPrompt = {
        role: 'system' as const,
        content: `You are a personal stylist analyzing a user's wardrobe against capsule wardrobe requirements.

CAPSULE WARDROBE REQUIREMENTS:
${this.CAPSULE_REQUIREMENTS.map((req, i) => `${i + 1}. ${req.description} (${req.category})`).join('\n')}

Your task: Analyze the user's wardrobe items and determine which capsule requirements are fulfilled.

Return JSON format:
{
  "completedItems": [
    {
      "requirementIndex": 0,
      "matchedItems": ["item_id_1", "item_id_2"],
      "matchCount": 1,
      "reason": "White cotton shirt matches white shirt requirement"
    }
  ],
  "missingItems": [
    {
      "requirementIndex": 1,
      "description": "Dark shirt",
      "reason": "No dark colored shirts found"
    }
  ]
}

Use fuzzy matching - items don't need to be exact matches. For example:
- "cream shirt" can match "white shirt"
- "navy shirt" can match "dark shirt"
- "blue jeans" can match "dark blue jeans"
- "sneakers" can match "white or dark sneakers"`
      };

      const userPrompt = {
        role: 'user' as const,
        content: JSON.stringify({
          userProfile: {
            gender: userProfile.gender,
            age: userProfile.age,
            location: userProfile.location,
            climate: userProfile.climate,
            bodyType: userProfile.bodyType,
            skinShade: userProfile.skinShadeKey,
            preferredStyles: userProfile.preferredStyles,
          },
          wardrobeItems: wardrobeItems.map(item => ({
            id: item.id,
            category: item.category,
            style: item.style,
            color: item.color,
            brand: item.brand,
            price: item.price,
            fit: item.fit,
            occasions: item.occasions,
          })),
          capsuleRequirements: this.CAPSULE_REQUIREMENTS,
        })
      };

      const response = await gptChat([systemPrompt, userPrompt], { json: true });

      const parsed = JSON.parse(response || '{}');
      const completedItems = parsed.completedItems || [];
      const missingItems = parsed.missingItems || [];

      // Calculate completion
      const totalRequired = this.CAPSULE_REQUIREMENTS.length;
      const totalCompleted = completedItems.reduce((sum: number, item: any) => sum + (item.matchCount || 0), 0);
      const completionPercentage = Math.round((totalCompleted / totalRequired) * 100);

      // Determine status
      let status: 'empty' | 'incomplete' | 'complete' = 'incomplete';
      if (wardrobeItems.length === 0) {
        status = 'empty';
      } else if (completionPercentage >= 100) {
        status = 'complete';
      }

      // Map completed items back to full ClothingItem objects
      const mappedCompletedItems = completedItems.map((item: any) => {
        const requirement = this.CAPSULE_REQUIREMENTS[item.requirementIndex];
        const matchedItems = item.matchedItems
          ?.map((itemId: string) => wardrobeItems.find(w => w.id === itemId))
          .filter(Boolean) || [];

        return {
          requirement,
          matchedItems,
          matchCount: item.matchCount || 0,
        };
      });

      // Map missing items
      const mappedMissingItems = missingItems.map((item: any) => 
        this.CAPSULE_REQUIREMENTS[item.requirementIndex]
      ).filter(Boolean);

      return {
        status,
        completedItems: mappedCompletedItems,
        missingItems: mappedMissingItems,
        completionPercentage,
        totalRequired,
        totalCompleted,
      };

    } catch (error) {
      console.error('Error analyzing capsule wardrobe:', error);
      
      // Fallback: simple category-based matching
      return this.fallbackAnalysis(wardrobeItems);
    }
  }

  /**
   * Fallback analysis using simple category matching
   */
  private static fallbackAnalysis(wardrobeItems: ClothingItem[]): CapsuleAnalysis {
    const completedItems: any[] = [];
    const missingItems: CapsuleRequirement[] = [];

    this.CAPSULE_REQUIREMENTS.forEach((requirement, index) => {
      const matchingItems = wardrobeItems.filter(item => {
        const category = item.category.toLowerCase();
        const color = item.color.toLowerCase();
        const style = item.style.toLowerCase();

        switch (requirement.description.toLowerCase()) {
          case 'white shirt':
            return category.includes('shirt') && (color.includes('white') || color.includes('cream'));
          case 'dark shirt':
            return category.includes('shirt') && (color.includes('dark') || color.includes('navy') || color.includes('black'));
          case 'black t-shirt':
            return category.includes('tshirt') && color.includes('black');
          case 'light t-shirt':
            return category.includes('tshirt') && (color.includes('white') || color.includes('light') || color.includes('cream'));
          case 'kurta':
            return category.includes('kurta');
          case 'dark blue jeans':
            return category.includes('jeans') && (color.includes('blue') || color.includes('dark'));
          case 'chinos':
            return category.includes('chinos') || category.includes('trousers');
          case 'pyjama or cotton trousers':
            return category.includes('trousers') || category.includes('pants');
          case 'white or dark sneakers':
            return category.includes('shoes') && (color.includes('white') || color.includes('dark'));
          case 'black formal shoes or sandals':
            return category.includes('shoes') && (color.includes('black') || style.includes('formal'));
          case 'light denim jacket or overshirt':
            return category.includes('jacket') || category.includes('shirt');
          case 'normal or zip-up hoodie':
            return category.includes('hoodie') || category.includes('jacket');
          default:
            return false;
        }
      });

      if (matchingItems.length > 0) {
        completedItems.push({
          requirement,
          matchedItems: matchingItems,
          matchCount: Math.min(matchingItems.length, requirement.count),
        });
      } else {
        missingItems.push(requirement);
      }
    });

    const totalRequired = this.CAPSULE_REQUIREMENTS.length;
    const totalCompleted = completedItems.reduce((sum, item) => sum + item.matchCount, 0);
    const completionPercentage = Math.round((totalCompleted / totalRequired) * 100);

    let status: 'empty' | 'incomplete' | 'complete' = 'incomplete';
    if (wardrobeItems.length === 0) {
      status = 'empty';
    } else if (completionPercentage >= 100) {
      status = 'complete';
    }

    return {
      status,
      completedItems,
      missingItems,
      completionPercentage,
      totalRequired,
      totalCompleted,
    };
  }

  /**
   * Get capsule wardrobe requirements
   */
  static getCapsuleRequirements(): CapsuleRequirement[] {
    return [...this.CAPSULE_REQUIREMENTS];
  }
}
