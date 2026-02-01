import { supabase, TABLES } from '@/config/supabase';
import { UserProfile, FeedbackEvent, ClothingItem } from '@/types';

// Lightweight embedding placeholder to avoid external deps
function simpleEmbeddingFromString(input: string): number[] {
  const out: number[] = new Array(16).fill(0);
  for (let i = 0; i < input.length; i++) {
    const idx = i % out.length;
    out[idx] = (out[idx] + input.charCodeAt(i)) % 1000;
  }
  // normalize
  const norm = Math.sqrt(out.reduce((s, v) => s + v * v, 0)) || 1;
  return out.map(v => Number((v / norm).toFixed(6)));
}

// User Profile Operations
export const userService = {
  async getProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data, error } = await supabase
        .from(TABLES.USERS)
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      
      if (!data) return null;
      
      // Map snake_case back to camelCase
      const profile: UserProfile = {
        email: data.email || '',
        preferredStyles: data.preferred_styles || [],
        category: data.category,
        size: data.size,
        budget: {
          min: data.budget_min || 500,
          max: data.budget_max || 3000,
        },
        gender: data.gender,
        age: data.age,
        location: data.location,
        climate: data.climate,
        bodyType: data.body_type,
        skinShadeKey: data.skin_shade_key,
      };
      
      return profile;
    } catch (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
  },

  async saveProfile(userId: string, profile: UserProfile): Promise<boolean> {
    try {
      
      // Map camelCase to snake_case for database
      const dbProfile = {
        id: userId,
        preferred_styles: profile.preferredStyles,
        category: profile.category,
        size: profile.size,
        budget_min: profile.budget.min,
        budget_max: profile.budget.max,
        gender: profile.gender,
        age: profile.age,
        location: profile.location,
        climate: profile.climate,
        body_type: profile.bodyType,
        skin_shade_key: profile.skinShadeKey,
        updated_at: new Date().toISOString(),
      };
      
      
      const { error } = await supabase
        .from(TABLES.USERS)
        .upsert(dbProfile, { 
          onConflict: 'id',
          ignoreDuplicates: false 
        });
      
      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }
      
      return true;
    } catch (error) {
      console.error('❌ Error saving profile:', error);
      return false;
    }
  },

  async createUser(userId: string, profile: UserProfile): Promise<boolean> {
    try {
      // Map camelCase to snake_case for database
      const dbProfile = {
        id: userId,
        preferred_styles: profile.preferredStyles,
        category: profile.category,
        size: profile.size,
        budget_min: profile.budget.min,
        budget_max: profile.budget.max,
        gender: profile.gender,
        age: profile.age,
        location: profile.location,
        climate: profile.climate,
        body_type: profile.bodyType,
        skin_shade_key: profile.skinShadeKey,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      
      const { error } = await supabase
        .from(TABLES.USERS)
        .insert(dbProfile);
      
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error creating user:', error);
      return false;
    }
  },
};

// Wardrobe Operations
export const wardrobeService = {
  async getWardrobe(userId: string): Promise<string[]> {
    try {
      const { data, error } = await supabase
        .from(TABLES.USER_WARDROBE)
        .select('clothing_item_id')
        .eq('user_id', userId);
      
      if (error) throw error;
      return data?.map(item => item.clothing_item_id) || [];
    } catch (error) {
      console.error('Error fetching wardrobe:', error);
      return [];
    }
  },

  async addToWardrobe(userId: string, clothingItemId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from(TABLES.USER_WARDROBE)
        .insert({
          user_id: userId,
          clothing_item_id: clothingItemId,
          added_at: new Date().toISOString(),
        });
      
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error adding to wardrobe:', error);
      return false;
    }
  },

  async removeFromWardrobe(userId: string, clothingItemId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from(TABLES.USER_WARDROBE)
        .delete()
        .eq('user_id', userId)
        .eq('clothing_item_id', clothingItemId);
      
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error removing from wardrobe:', error);
      return false;
    }
  },
};

// Feedback Operations
export const feedbackService = {
  async getFeedback(userId: string): Promise<FeedbackEvent[]> {
    try {
      const { data, error } = await supabase
        .from(TABLES.FEEDBACK_EVENTS)
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching feedback:', error);
      return [];
    }
  },

  async addFeedback(userId: string, feedback: FeedbackEvent): Promise<boolean> {
    try {
      const { error } = await supabase
        .from(TABLES.FEEDBACK_EVENTS)
        .insert({
          user_id: userId,
          item_id: feedback.itemId,
          action: feedback.action,
          context: {},
          created_at: new Date().toISOString(),
        });
      
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error adding feedback:', error);
      return false;
    }
  },
};

// Clothing Items Operations
export const clothingService = {
  async getClothingItems(limit: number = 50): Promise<ClothingItem[]> {
    try {
      const { data, error } = await supabase
        .from('clothes_shoes_dataset')
        .select('*')
        .limit(limit);
      
      if (error) throw error;
      // Ensure embeddings exist if provided as jsonb arrays
      const items = (data || []) as any[];
      return items.map(it => ({
        ...it,
        embedding: Array.isArray(it.embedding) ? it.embedding : undefined,
      }));
    } catch (error) {
      console.error('Error fetching clothing items:', error);
      return [];
    }
  },

  async getClothingItemById(id: string): Promise<ClothingItem | null> {
    try {
      const { data, error } = await supabase
        .from('clothes_shoes_dataset')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      if (!data) return null as any;
      return {
        ...data,
        embedding: Array.isArray((data as any).embedding) ? (data as any).embedding : undefined,
      } as any;
    } catch (error) {
      console.error('Error fetching clothing item:', error);
      return null;
    }
  },

  async searchClothingItems(filters: {
    style?: string;
    category?: string;
    size?: string;
    priceMin?: number;
    priceMax?: number;
    gender?: string;
  }): Promise<ClothingItem[]> {
    try {
      let query = supabase.from('clothes_shoes_dataset').select('*');
      
      if (filters.style) {
        query = query.eq('style', filters.style);
      }
      if (filters.category) {
        query = query.eq('category', filters.category);
      }
      if (filters.gender) {
        query = query.eq('gender', filters.gender);
      }
      if (filters.priceMin) {
        query = query.gte('price', filters.priceMin);
      }
      if (filters.priceMax) {
        query = query.lte('price', filters.priceMax);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error searching clothing items:', error);
      return [];
    }
  },
};

// Wardrobe Photos (uploads) Operations
export const wardrobePhotoService = {
  async addPhoto(userId: string, photoOrBase64: string, extractedTags: any = {}): Promise<boolean> {
    try {
      let photo_url = photoOrBase64;
      // If input is base64, upload to storage and get URL
      if (photo_url && photo_url.startsWith('data:image')) {
        const uploadedUrl = await import('./imageUploadService').then(m => m.uploadBase64ToSupabase(photo_url, userId));
        if (!uploadedUrl) {
          console.error('Failed to upload base64 image to storage.');
          return false;
        }
        photo_url = uploadedUrl;
      }
      // If input is a local file path, upload to storage and get URL (does not affect current flow)
      else if (photo_url && (photo_url.startsWith('file://') || photo_url.startsWith('content://'))) {
        try {
          const uploadedUrl = await import('./imageUploadService').then(m => m.uploadLocalImageToStorage(photo_url));
          if (uploadedUrl) {
            photo_url = uploadedUrl;
          }
        } catch (err) {
          console.error('Failed to upload local file image to storage:', err);
        }
      }

      // generate a lightweight embedding from URL+tags as placeholder
      const emb = simpleEmbeddingFromString(`${photo_url}|${JSON.stringify(extractedTags)}`);

      // Extract outfit images from extractedTags
      const extractedOutfitImages = extractedTags.extracted_items || [];

      const { error } = await supabase
        .from('user_wardrobe_photos')
        .insert({
          user_id: userId,
          photo_url,
          embedding: emb,
          extracted_tags: extractedTags,
          extracted_outfit_images: extractedOutfitImages,
          extraction_status: extractedOutfitImages.length > 0 ? 'completed' : 'failed',
          processing_time_ms: extractedTags.processing_time_ms || 0,
          created_at: new Date().toISOString(),
        });
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error saving wardrobe photo:', error);
      return false;
    }
  },

  async getPhotosByUserId(userId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('user_wardrobe_photos')
        .select('*')
        .eq('user_id', userId)
        .eq('extraction_status', 'completed')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching wardrobe photos:', error);
      return [];
    }
  },

  /**
   * Get a single extracted outfit image by composite id in the form `photo_<WARDROBE_PHOTO_ID>_<index>`
   * Returns the raw extracted item object (may include `image_url`, `item`, `category`, etc.)
   */
  async getExtractedItemByCompositeId(compositeId: string): Promise<any | null> {
    try {
      if (!compositeId || !compositeId.startsWith('photo_')) return null;
      const parts = compositeId.split('_');
      if (parts.length < 3) return null;
      const photoId = parts[1];
      const index = Number(parts[2]);

      // Log the intended query for debugging (SQL-like representation)
      try {} catch (e) {
        // ignore logging errors
      }

      const { data, error } = await supabase
        .from('user_wardrobe_photos')
        .select('id, extracted_outfit_images, extracted_tags')
        .eq('id', photoId)
        .single();

      // Safe debug preview: `extracted_outfit_images` is typically an array.
      // Avoid accessing properties like `.description` which don't exist on arrays.
      const preview = (() => {
        if (!data) return null;
        const arr = data.extracted_outfit_images;
        if (Array.isArray(arr)) {
          const firstKeys = arr.length > 0 ? Object.keys(arr[0]) : [];
          // If cropped_url exists, include its length and a short snippet only
          let croppedPreview = null as null | { length: number; snippet: string };
          if (arr.length > 0 && arr[0].cropped_url) {
            const full = String(arr[0].cropped_url);
            croppedPreview = { length: full.length, snippet: full.slice(0, 200) };
          }
          return {
            count: arr.length,
            firstItemKeys: firstKeys,
            croppedPreview
          };
        }
        return { type: typeof arr };
      })();
      if (error) {
        console.warn('Could not load wardrobe photo for id', photoId, error.message || error);
        return null;
      }

      const extracted = (data?.extracted_outfit_images || []) as any[];
      if (!Array.isArray(extracted) || extracted.length === 0) return null;
      const item = extracted[index];
      if (!item) return null;

      // Prefer `cropped_url` (base64) if available; otherwise fall back to known fields
      const imageUrl = item.cropped_url || item.image_url || item.extracted_image_url || null;

      // If we don't have a cropped/image url, try fallback to extracted_tags.extracted_items
      if (!imageUrl && data?.extracted_tags?.extracted_items && Array.isArray(data.extracted_tags.extracted_items)) {
        const fallback = data.extracted_tags.extracted_items[index];
        if (fallback) {
          const fallbackImage = fallback.cropped_url || fallback.image_url || fallback.extracted_image_url || null;
          return { ...fallback, image_url: fallbackImage, wardrobe_photo_id: data.id };
        }
      }

      return { ...item, image_url: imageUrl, wardrobe_photo_id: data.id };
    } catch (error) {
      console.error('Error fetching extracted item by composite id:', compositeId, error);
      return null;
    }
  },

  /**
   * Fetch wardrobe items for a user from user_wardrobe_photos (id, extracted_outfit_images)
   */
  async getUserWardrobeExtractedImages(userId: string): Promise<Array<{ id: string; extracted_outfit_images: any[] }>> {
    try {
      const { data, error } = await supabase
        .from('user_wardrobe_photos')
        .select('id, extracted_outfit_images')
        .eq('user_id', userId)
        .eq('extraction_status', 'completed')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching user wardrobe extracted images:', error);
      return [];
    }
  },
};

// Recommendations Operations
export const recommendationService = {
  async saveRecommendation(userId: string, clothingItemId: string, score: number): Promise<boolean> {
    try {
      const { error } = await supabase
        .from(TABLES.RECOMMENDATIONS)
        .insert({
          user_id: userId,
          clothing_item_id: clothingItemId,
          score,
          created_at: new Date().toISOString(),
        });
      
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error saving recommendation:', error);
      return false;
    }
  },

  async getRecommendations(userId: string, limit: number = 20): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from(TABLES.RECOMMENDATIONS)
        .select(`
          *,
          clothing_items (*)
        `)
        .eq('user_id', userId)
        .order('score', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting recommendations:', error);
      return [];
    }
  },
};

// Export upload stats service
export { uploadStatsService } from './uploadStatsService';
