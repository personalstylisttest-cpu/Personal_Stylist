// Environment Configuration Helper
export const config = {
  // OpenAI API Configuration
  get openaiApiKey() {
    const key = 
      process.env.EXPO_PUBLIC_OPENAI_API_KEY || 
      process.env.OPENAI_API_KEY ||
      process.env.REACT_APP_OPENAI_API_KEY;
    
    return key;
  },
  
  // OpenAI Model Configuration
  get openaiModel() {
    const model = 
      process.env.EXPO_PUBLIC_OPENAI_MODEL ||
      process.env.OPENAI_MODEL ||
      'gpt-4o';
    
    return model;
  },

  // Hugging Face API Configuration
  get huggingfaceApiKey() {
    const key = 
      process.env.EXPO_PUBLIC_HUGGINGFACE_API_KEY || 
      process.env.HUGGINGFACE_API_KEY ||
      process.env.REACT_APP_HUGGINGFACE_API_KEY;
    
    return key;
  },

  // PicWish API Configuration
  get picWishApiKey() {
    const key =
      process.env.EXPO_PUBLIC_PICWISH_API_KEY ||
      process.env.PICWISH_API_KEY ||
      process.env.REACT_APP_PICWISH_API_KEY;

    return key;
  },

  // Mask Application Backend URL
  get maskApplyBackendUrl() {
    const url = process.env.EXPO_PUBLIC_MASK_APPLY_BACKEND_URL;
    
    if (url) {
      // Warn if using localhost (won't work in React Native)
      if (url.includes('localhost') || url.includes('127.0.0.1')) {
        console.warn('⚠️ WARNING: localhost/127.0.0.1 URLs do not work in React Native!');
        console.warn('   Use your computer\'s IP address: http://192.168.x.x:3001');
        console.warn('   See FIX_LOCALHOST_URL.md for details');
      }
    } else {
    }
    
    return url;
  },

  // Supabase Edge Function URL for Mask Application
  get supabaseFunctionApplyMask() {
    const url = process.env.EXPO_PUBLIC_SUPABASE_FUNCTION_APPLY_MASK;
    return url;
  },

  // Debug all environment variables
  debugEnvVars() {
  }
};

export default config;


