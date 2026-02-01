// Debug Service for Outfit Extraction Issues
import config from '@/config/envConfig';

export interface DebugInfo {
  api_keys_available: {
    huggingface: boolean;
    openai: boolean;
  };
  environment_variables: {
    node_env: string;
    expo_public_hf_key: boolean;
    huggingface_key: boolean;
  };
  extraction_debug: {
    photo_data: any;
    extracted_tags: any;
    processing_status: string;
    error_details: string;
  };
  recommendations: string[];
}

export class OutfitExtractionDebugService {
  
  /**
   * Debug extraction issues for a specific photo
   */
  static async debugExtraction(wardrobePhotoId: string): Promise<DebugInfo> {
    try {
      
      // Check API keys
      const apiKeys = this.checkApiKeys();
      
      // Check environment variables
      const envVars = this.checkEnvironmentVariables();
      
      // Get photo data and analyze
      const photoData = await this.getPhotoData(wardrobePhotoId);
      const extractionDebug = this.analyzeExtractionData(photoData);
      
      // Generate recommendations
      const recommendations = this.generateRecommendations(apiKeys, envVars, extractionDebug);
      
      const debugInfo: DebugInfo = {
        api_keys_available: apiKeys,
        environment_variables: envVars,
        extraction_debug: extractionDebug,
        recommendations
      };
      
      return debugInfo;
      
    } catch (error) {
      console.error('❌ Debug failed:', error);
      
      return {
        api_keys_available: { huggingface: false, openai: false },
        environment_variables: { node_env: 'unknown', expo_public_hf_key: false, huggingface_key: false },
        extraction_debug: {
          photo_data: null,
          extracted_tags: null,
          processing_status: 'debug_failed',
          error_details: error instanceof Error ? error.message : 'Unknown error'
        },
        recommendations: ['Debug service failed - check console logs']
      };
    }
  }
  
  /**
   * Check if API keys are available
   */
  private static checkApiKeys(): { huggingface: boolean; openai: boolean } {
    const hfKey = config.huggingfaceApiKey;
    const openaiKey = config.openaiApiKey;
    
    
    return {
      huggingface: !!hfKey,
      openai: !!openaiKey
    };
  }
  
  /**
   * Check environment variables
   */
  private static checkEnvironmentVariables(): { node_env: string; expo_public_hf_key: boolean; huggingface_key: boolean } {
    const nodeEnv = process.env.NODE_ENV || 'unknown';
    const expoPublicHfKey = !!process.env.EXPO_PUBLIC_HUGGINGFACE_API_KEY;
    const hfKey = !!process.env.HUGGINGFACE_API_KEY;
    
    
    return {
      node_env: nodeEnv,
      expo_public_hf_key: expoPublicHfKey,
      huggingface_key: hfKey
    };
  }
  
  /**
   * Get photo data from database
   */
  private static async getPhotoData(wardrobePhotoId: string): Promise<any> {
    try {
      // This would normally use supabase, but for debugging we'll return mock data
      // In real implementation, you'd query the database here
      
      
      // Mock data based on your example
      return {
        id: wardrobePhotoId,
        user_id: 'user_1759605967647_c1pcizznw',
        photo_url: 'file:///data/user/0/host.exp.exponent/cache/ImagePicker/a15aa4c1-2a5c-409b-a097-6ccf95b8abae.jpeg',
        extracted_tags: {
          extracted_items: [],
          extraction_method: 'direct_huggingface',
          extraction_timestamp: '2025-10-22T17:13:21.543Z',
          total_items_extracted: 0
        },
        extraction_status: 'pending',
        processing_time_ms: 0,
        extraction_error: null
      };
      
    } catch (error) {
      console.error('Error fetching photo data:', error);
      return null;
    }
  }
  
  /**
   * Analyze extraction data
   */
  private static analyzeExtractionData(photoData: any): any {
    if (!photoData) {
      return {
        photo_data: null,
        extracted_tags: null,
        processing_status: 'no_data',
        error_details: 'Photo data not found'
      };
    }
    
    const extractedTags = photoData.extracted_tags || {};
    const extractedItems = extractedTags.extracted_items || [];
    
    let processingStatus = 'unknown';
    let errorDetails = '';
    
    if (photoData.extraction_status === 'pending') {
      processingStatus = 'never_started';
      errorDetails = 'Extraction process never started - check if API calls are being made';
    } else if (photoData.extraction_status === 'processing') {
      processingStatus = 'stuck_processing';
      errorDetails = 'Extraction process started but never completed';
    } else if (photoData.extraction_status === 'failed') {
      processingStatus = 'failed';
      errorDetails = photoData.extraction_error || 'Unknown failure reason';
    } else if (photoData.extraction_status === 'completed') {
      if (extractedItems.length === 0) {
        processingStatus = 'completed_but_empty';
        errorDetails = 'Process completed but no items were extracted';
      } else {
        processingStatus = 'completed_successfully';
        errorDetails = 'Process completed successfully';
      }
    }
    
    return {
      photo_data: photoData,
      extracted_tags: extractedTags,
      processing_status: processingStatus,
      error_details: errorDetails
    };
  }
  
  /**
   * Generate recommendations based on debug info
   */
  private static generateRecommendations(
    apiKeys: { huggingface: boolean; openai: boolean },
    envVars: { node_env: string; expo_public_hf_key: boolean; huggingface_key: boolean },
    extractionDebug: any
  ): string[] {
    const recommendations: string[] = [];
    
    // API Key recommendations
    if (!apiKeys.huggingface) {
      recommendations.push('❌ CRITICAL: Hugging Face API key is missing');
      recommendations.push('   → Add EXPO_PUBLIC_HUGGINGFACE_API_KEY to your .env file');
      recommendations.push('   → Restart your development server after adding the key');
    }
    
    // Environment variable recommendations
    if (!envVars.expo_public_hf_key && !envVars.huggingface_key) {
      recommendations.push('❌ CRITICAL: No Hugging Face API key found in environment variables');
      recommendations.push('   → Check your .env file format and location');
      recommendations.push('   → Ensure no spaces around the = sign in .env file');
    }
    
    // Processing status recommendations
    switch (extractionDebug.processing_status) {
      case 'never_started':
        recommendations.push('🔧 ISSUE: Extraction process never started');
        recommendations.push('   → Check if the Extract Outfit button is properly connected');
        recommendations.push('   → Verify that the DirectOutfitExtractionService is imported correctly');
        break;
        
      case 'stuck_processing':
        recommendations.push('🔧 ISSUE: Extraction process started but never completed');
        recommendations.push('   → Check network connection');
        recommendations.push('   → Verify Hugging Face API is accessible');
        recommendations.push('   → Check for API rate limits');
        break;
        
      case 'failed':
        recommendations.push('🔧 ISSUE: Extraction process failed');
        recommendations.push(`   → Error: ${extractionDebug.error_details}`);
        recommendations.push('   → Check Hugging Face API key validity');
        recommendations.push('   → Verify image format is supported');
        break;
        
      case 'completed_but_empty':
        recommendations.push('🔧 ISSUE: Process completed but no items extracted');
        recommendations.push('   → Try uploading a clearer photo');
        recommendations.push('   → Ensure clothing items are clearly visible');
        recommendations.push('   → Check if the image contains recognizable clothing');
        break;
    }
    
    // General recommendations
    if (recommendations.length === 0) {
      recommendations.push('✅ No obvious issues detected');
      recommendations.push('   → Check console logs for detailed error messages');
      recommendations.push('   → Try uploading a different photo');
    }
    
    return recommendations;
  }
  
  /**
   * Test Hugging Face API connectivity
   */
  static async testHuggingFaceAPI(): Promise<{
    success: boolean;
    response_time_ms: number;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      const hfKey = config.huggingfaceApiKey;
      
      if (!hfKey) {
        return {
          success: false,
          response_time_ms: 0,
          error: 'Hugging Face API key not found'
        };
      }
      
      // Test with a simple API call
      const response = await fetch('https://api-inference.huggingface.co/models/facebook/sam-vit-huge', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${hfKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: 'test'
        })
      });
      
      const responseTime = Date.now() - startTime;
      
      if (response.ok) {
        return {
          success: true,
          response_time_ms: responseTime
        };
      } else {
        const errorText = await response.text();
        return {
          success: false,
          response_time_ms: responseTime,
          error: `API Error ${response.status}: ${errorText}`
        };
      }
      
    } catch (error) {
      return {
        success: false,
        response_time_ms: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Get comprehensive debug report
   */
  static async getDebugReport(wardrobePhotoId: string): Promise<string> {
    const debugInfo = await this.debugExtraction(wardrobePhotoId);
    const apiTest = await this.testHuggingFaceAPI();
    
    let report = '🔍 OUTFIT EXTRACTION DEBUG REPORT\n';
    report += '=====================================\n\n';
    
    // API Keys Section
    report += '🔑 API KEYS:\n';
    report += `   Hugging Face: ${debugInfo.api_keys_available.huggingface ? '✅ Available' : '❌ Missing'}\n`;
    report += `   OpenAI: ${debugInfo.api_keys_available.openai ? '✅ Available' : '❌ Missing'}\n\n`;
    
    // Environment Variables Section
    report += '🌍 ENVIRONMENT VARIABLES:\n';
    report += `   NODE_ENV: ${debugInfo.environment_variables.node_env}\n`;
    report += `   EXPO_PUBLIC_HUGGINGFACE_API_KEY: ${debugInfo.environment_variables.expo_public_hf_key ? '✅ Set' : '❌ Not Set'}\n`;
    report += `   HUGGINGFACE_API_KEY: ${debugInfo.environment_variables.huggingface_key ? '✅ Set' : '❌ Not Set'}\n\n`;
    
    // Extraction Debug Section
    report += '📸 EXTRACTION DEBUG:\n';
    report += `   Processing Status: ${debugInfo.extraction_debug.processing_status}\n`;
    report += `   Error Details: ${debugInfo.extraction_debug.error_details}\n`;
    report += `   Items Extracted: ${debugInfo.extraction_debug.extracted_tags?.total_items_extracted || 0}\n\n`;
    
    // API Test Section
    report += '🌐 API CONNECTIVITY TEST:\n';
    report += `   Hugging Face API: ${apiTest.success ? '✅ Connected' : '❌ Failed'}\n`;
    report += `   Response Time: ${apiTest.response_time_ms}ms\n`;
    if (apiTest.error) {
      report += `   Error: ${apiTest.error}\n`;
    }
    report += '\n';
    
    // Recommendations Section
    report += '💡 RECOMMENDATIONS:\n';
    debugInfo.recommendations.forEach((rec, index) => {
      report += `   ${index + 1}. ${rec}\n`;
    });
    
    return report;
  }
}


