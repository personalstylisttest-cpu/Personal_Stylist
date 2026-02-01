// GPT Configuration Service
// This handles environment variables and feature flags for GPT integration

// For React Native, we'll use a simple config object instead of process.env
export const GPT_CONFIG = {
  // Set these manually or use a proper env setup for React Native
  apiKey: process.env.OPENAI_API_KEY, // Add your API key here
  model: (process.env.EXPO_PUBLIC_OPENAI_MODEL as string) || 'gpt-4o',
  // Separate, validated model for Assistants API (v2)
  assistantModel: (process.env.EXPO_PUBLIC_OPENAI_ASSISTANT_MODEL as string) || 'gpt-4o-mini',
  // Image generation model (Images API)
  imageModel: (process.env.EXPO_PUBLIC_OPENAI_IMAGE_MODEL as string) || 'gpt-image-1',
  enabled: true, // Set to false to disable GPT
  
  // Fallback settings
  maxTokens: 1000,
  temperature: 0.7,
};

export function isGptEnabled(): boolean {
  return GPT_CONFIG.enabled && !!GPT_CONFIG.apiKey;
}

export function getGptConfig() {
  if (!isGptEnabled()) {
    console.warn('GPT is disabled or API key not configured');
  }
  return GPT_CONFIG;
}

/**
 * Returns a supported model for the Assistants API.
 * Falls back to 'gpt-4o-mini' when an unsupported model (e.g., 'gpt-5') is configured.
 */
export function getAssistantModel(): string {
  const configured =
    (GPT_CONFIG as any).assistantModel ||
    (process.env.EXPO_PUBLIC_OPENAI_ASSISTANT_MODEL as string) ||
    GPT_CONFIG.model;

  // Known good defaults for Assistants v2 as of 2025
  const supportedDefaults = ['gpt-4o-mini', 'gpt-4o', 'o3-mini'];

  // If clearly unsupported (e.g., gpt-5 or empty), force fallback
  if (!configured || /(^|\b)gpt-5\b/i.test(configured)) {
    return 'gpt-4o-mini';
  }

  // If the configured one is one of our supported defaults, use it
  if (supportedDefaults.includes(configured)) {
    return configured;
  }

  // Otherwise, prefer a safe default
  return 'gpt-4o-mini';
}

/**
 * Returns a supported model for the Images API.
 * Defaults to 'gpt-image-1' and guards against clearly invalid values.
 */
export function getImageModel(): string {
  const configured =
    (GPT_CONFIG as any).imageModel ||
    (process.env.EXPO_PUBLIC_OPENAI_IMAGE_MODEL as string) ||
    'gpt-image-1';

  // Only 'gpt-image-1' is currently supported in this app
  if (!configured || /(^|\b)gpt-5\b/i.test(configured)) {
    return 'gpt-image-1';
  }
  return configured;
}
