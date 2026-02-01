// Upload Stats Service for tracking user photo uploads
import { supabase } from '@/config/supabase';

export interface UploadStats {
  id: string;
  user_id: string;
  upload_count: number;
  created_at: string;
  updated_at: string;
}

export const uploadStatsService = {
  /**
   * Get upload count for a user
   */
  async getUploadCount(userId: string): Promise<number> {
    try {
      const { data, error } = await supabase
        .from('user_upload_stats')
        .select('upload_count')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No record found, return 0
          return 0;
        }
        throw error;
      }

      return data?.upload_count || 0;
    } catch (error) {
      console.error('Error getting upload count:', error);
      return 0;
    }
  },

  /**
   * Initialize upload stats for a new user (only if not already exists)
   */
  async initializeUploadStats(userId: string): Promise<boolean> {
    try {
      // First check if stats already exist
      const existingStats = await this.getUploadStats(userId);
      if (existingStats) {
        return true;
      }

      // Use upsert to safely create or update
      const { error } = await supabase
        .from('user_upload_stats')
        .upsert({
          user_id: userId,
          upload_count: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) {
        console.error('Error initializing upload stats:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error initializing upload stats:', error);
      return false;
    }
  },

  /**
   * Increment upload count after photo upload
   */
  async incrementUploadCount(userId: string): Promise<boolean> {
    try {
      // Read current count safely then write new value
      const current = await this.getUploadCount(userId);
      const newCount = (current || 0) + 1;

      const { error } = await supabase
        .from('user_upload_stats')
        .upsert({
          user_id: userId,
          upload_count: newCount,
          updated_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      return true;
    } catch (error) {
      console.error('Error incrementing upload count:', error);
      return false;
    }
  },

  /**
   * Get full upload stats for a user
   */
  async getUploadStats(userId: string): Promise<UploadStats | null> {
    try {
      const { data, error } = await supabase
        .from('user_upload_stats')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error getting upload stats:', error);
      return null;
    }
  },

  /**
   * Calculate items to show based on upload count
   * Formula: ((n / 2) + 1) * 10 where n = upload_count
   */
  calculateItemsToShow(uploadCount: number): number {
    return Math.floor((uploadCount / 2) + 1) * 10;
  },

  /**
   * Get upload stats and calculate items to show
   */
  async getItemsToShow(userId: string): Promise<{ uploadCount: number; itemsToShow: number }> {
    const uploadCount = await this.getUploadCount(userId);
    const itemsToShow = this.calculateItemsToShow(uploadCount);
    
    return { uploadCount, itemsToShow };
  }
};
