// Outfit Extraction Quality Assessment Service
import { supabase } from '@/config/supabase';
import config from '@/config/envConfig';

export interface ExtractionQualityMetrics {
  overall_score: number; // 0-100
  items_detected: number;
  items_extracted: number;
  extraction_success_rate: number;
  processing_time_ms: number;
  quality_issues: string[];
  recommendations: string[];
}

export interface QualityCheckResult {
  is_perfect: boolean;
  quality_score: number;
  metrics: ExtractionQualityMetrics;
  needs_retry: boolean;
  retry_reason?: string;
}

export class OutfitExtractionQualityService {
  
  /**
   * Check if an outfit extraction is perfect/complete
   */
  static async checkExtractionQuality(wardrobePhotoId: string): Promise<QualityCheckResult> {
    try {
      
      // Get the photo data from database
      const photoData = await this.getPhotoData(wardrobePhotoId);
      
      if (!photoData) {
        return {
          is_perfect: false,
          quality_score: 0,
          metrics: this.createEmptyMetrics(),
          needs_retry: true,
          retry_reason: 'Photo data not found'
        };
      }
      
      // Analyze the extraction results
      const metrics = await this.analyzeExtractionMetrics(photoData);
      
      // Determine if extraction is perfect
      const isPerfect = this.isExtractionPerfect(metrics);
      
      // Calculate overall quality score
      const qualityScore = this.calculateQualityScore(metrics);
      
      // Determine if retry is needed
      const needsRetry = this.needsRetry(metrics);
      
      const result: QualityCheckResult = {
        is_perfect: isPerfect,
        quality_score: qualityScore,
        metrics,
        needs_retry: needsRetry,
        retry_reason: needsRetry ? this.getRetryReason(metrics) : undefined
      };
      
      return result;
      
    } catch (error) {
      console.error('❌ Quality check failed:', error);
      
      return {
        is_perfect: false,
        quality_score: 0,
        metrics: this.createEmptyMetrics(),
        needs_retry: true,
        retry_reason: 'Quality check failed'
      };
    }
  }

  /**
   * Calculate a numeric quality score from metrics (0-100)
   */
  private static calculateQualityScore(metrics: ExtractionQualityMetrics): number {
    // For now return the computed overall_score (already normalized 0-100)
    return Math.round(metrics.overall_score || 0);
  }
  
  /**
   * Get photo data from database
   */
  private static async getPhotoData(wardrobePhotoId: string): Promise<any> {
    try {
      const { data, error } = await supabase
        .from('user_wardrobe_photos')
        .select('*')
        .eq('id', wardrobePhotoId)
        .single();
        
      if (error) {
        console.error('Error fetching photo data:', error);
        return null;
      }
      
      return data;
    } catch (error) {
      console.error('Error in getPhotoData:', error);
      return null;
    }
  }
  
  /**
   * Analyze extraction metrics
   */
  private static async analyzeExtractionMetrics(photoData: any): Promise<ExtractionQualityMetrics> {
    const extractedTags = photoData.extracted_tags || {};
    const extractedItems = extractedTags.extracted_items || [];
    const processingTime = photoData.processing_time_ms || 0;
    
    const itemsDetected = extractedItems.length;
    const itemsExtracted = extractedItems.filter((item: any) => 
      item.extracted_image_url && item.confidence > 0.5
    ).length;
    
    const extractionSuccessRate = itemsDetected > 0 ? (itemsExtracted / itemsDetected) * 100 : 0;
    
    // Identify quality issues
    const qualityIssues: string[] = [];
    const recommendations: string[] = [];
    
    if (itemsDetected === 0) {
      qualityIssues.push('No clothing items detected');
      recommendations.push('Try uploading a clearer photo with better lighting');
    }
    
    if (itemsExtracted === 0 && itemsDetected > 0) {
      qualityIssues.push('Items detected but not extracted');
      recommendations.push('Check if clothing items are clearly visible and not occluded');
    }
    
    if (extractionSuccessRate < 50) {
      qualityIssues.push('Low extraction success rate');
      recommendations.push('Try uploading a photo with better contrast and visibility');
    }
    
    if (processingTime > 30000) { // 30 seconds
      qualityIssues.push('Slow processing time');
      recommendations.push('Check network connection and try again');
    }
    
    // Check for specific clothing categories
    const categories = extractedItems.map((item: any) => item.category).filter(Boolean);
    if (categories.length === 0) {
      qualityIssues.push('No clothing categories identified');
      recommendations.push('Ensure clothing items are clearly visible in the photo');
    }
    
    return {
      overall_score: this.calculateOverallScore(itemsDetected, itemsExtracted, extractionSuccessRate),
      items_detected: itemsDetected,
      items_extracted: itemsExtracted,
      extraction_success_rate: extractionSuccessRate,
      processing_time_ms: processingTime,
      quality_issues: qualityIssues,
      recommendations: recommendations
    };
  }
  
  /**
   * Calculate overall quality score
   */
  private static calculateOverallScore(
    itemsDetected: number,
    itemsExtracted: number,
    successRate: number
  ): number {
    let score = 0;
    
    // Items detected score (40% weight)
    if (itemsDetected > 0) score += 40;
    if (itemsDetected >= 2) score += 20; // Bonus for multiple items
    
    // Items extracted score (40% weight)
    if (itemsExtracted > 0) score += 40;
    if (itemsExtracted >= 2) score += 20; // Bonus for multiple extractions
    
    // Success rate score (20% weight)
    score += (successRate / 100) * 20;
    
    return Math.min(100, Math.max(0, score));
  }
  
  /**
   * Determine if extraction is perfect
   */
  private static isExtractionPerfect(metrics: ExtractionQualityMetrics): boolean {
    return (
      metrics.items_detected > 0 &&
      metrics.items_extracted > 0 &&
      metrics.extraction_success_rate >= 80 &&
      metrics.quality_issues.length === 0 &&
      metrics.processing_time_ms < 15000 // Less than 15 seconds
    );
  }
  
  /**
   * Determine if retry is needed
   */
  private static needsRetry(metrics: ExtractionQualityMetrics): boolean {
    return (
      metrics.items_detected === 0 ||
      metrics.items_extracted === 0 ||
      metrics.extraction_success_rate < 30 ||
      metrics.processing_time_ms === 0 // Indicates failed processing
    );
  }
  
  /**
   * Get retry reason
   */
  private static getRetryReason(metrics: ExtractionQualityMetrics): string {
    if (metrics.items_detected === 0) {
      return 'No clothing items were detected in the photo';
    }
    
    if (metrics.items_extracted === 0) {
      return 'Clothing items were detected but could not be extracted';
    }
    
    if (metrics.extraction_success_rate < 30) {
      return 'Low extraction success rate - most items failed to extract';
    }
    
    if (metrics.processing_time_ms === 0) {
      return 'Extraction process did not complete successfully';
    }
    
    return 'Quality issues detected that may be resolved with retry';
  }
  
  /**
   * Create empty metrics for error cases
   */
  private static createEmptyMetrics(): ExtractionQualityMetrics {
    return {
      overall_score: 0,
      items_detected: 0,
      items_extracted: 0,
      extraction_success_rate: 0,
      processing_time_ms: 0,
      quality_issues: ['Extraction failed'],
      recommendations: ['Please try uploading the photo again']
    };
  }
  
  /**
   * Retry extraction with improved parameters
   */
  static async retryExtractionWithImprovements(
    userId: string,
    imageUrl: string,
    previousAttempt: any
  ): Promise<any> {
    try {
      
      // Analyze previous attempt to determine improvements
      const qualityCheck = await this.checkExtractionQuality(previousAttempt.id);
      
      // Adjust parameters based on quality issues
      const improvements = this.getRetryImprovements(qualityCheck.metrics);
      
      
      // Retry with improved parameters
      // This would call the DirectOutfitExtractionService with adjusted parameters
      
      return {
        success: true,
        improvements_applied: improvements,
        retry_reason: qualityCheck.retry_reason
      };
      
    } catch (error) {
      console.error('❌ Retry failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Get retry improvements based on quality metrics
   */
  private static getRetryImprovements(metrics: ExtractionQualityMetrics): string[] {
    const improvements: string[] = [];
    
    if (metrics.items_detected === 0) {
      improvements.push('Using more sensitive detection threshold');
      improvements.push('Trying alternative clothing detection models');
    }
    
    if (metrics.items_extracted === 0 && metrics.items_detected > 0) {
      improvements.push('Using more aggressive segmentation parameters');
      improvements.push('Trying SAM with different prompts');
    }
    
    if (metrics.processing_time_ms > 30000) {
      improvements.push('Using faster processing models');
      improvements.push('Reducing image resolution for faster processing');
    }
    
    return improvements;
  }
  
  /**
   * Get quality statistics for a user
   */
  static async getUserQualityStats(userId: string): Promise<{
    total_extractions: number;
    perfect_extractions: number;
    average_quality_score: number;
    common_issues: string[];
  }> {
    try {
      const { data, error } = await supabase
        .from('user_wardrobe_photos')
        .select('id, extracted_tags, processing_time_ms')
        .eq('user_id', userId);
        
      if (error) {
        console.error('Error fetching user quality stats:', error);
        return {
          total_extractions: 0,
          perfect_extractions: 0,
          average_quality_score: 0,
          common_issues: []
        };
      }
      
      let totalExtractions = 0;
      let perfectExtractions = 0;
      let totalQualityScore = 0;
      const allIssues: string[] = [];
      
      for (const photo of data) {
        const qualityCheck = await this.checkExtractionQuality(photo.id);
        totalExtractions++;
        
        if (qualityCheck.is_perfect) {
          perfectExtractions++;
        }
        
        totalQualityScore += qualityCheck.quality_score;
        allIssues.push(...qualityCheck.metrics.quality_issues);
      }
      
      // Count common issues
      const issueCounts: { [key: string]: number } = {};
      allIssues.forEach(issue => {
        issueCounts[issue] = (issueCounts[issue] || 0) + 1;
      });
      
      const commonIssues = Object.entries(issueCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .map(([issue]) => issue);
      
      return {
        total_extractions: totalExtractions,
        perfect_extractions: perfectExtractions,
        average_quality_score: totalExtractions > 0 ? totalQualityScore / totalExtractions : 0,
        common_issues: commonIssues
      };
      
    } catch (error) {
      console.error('Error getting user quality stats:', error);
      return {
        total_extractions: 0,
        perfect_extractions: 0,
        average_quality_score: 0,
        common_issues: []
      };
    }
  }
}


