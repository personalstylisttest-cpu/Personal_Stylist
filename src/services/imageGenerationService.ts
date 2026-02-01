// Image Generation Service using OpenAI Images API (gpt-image-1)
import { GPT_CONFIG, getImageModel } from '@/config/gptConfig';

export type ImageSize = '256x256' | '512x512' | '1024x1024';

export interface GenerateImageOptions {
  size?: ImageSize;
  asBase64?: boolean; // if true, returns data URL; otherwise returns remote URL
  user?: string; // optional user identifier for safety tracking
}

export interface GeneratedImage {
  url?: string; // when asBase64 is false
  base64DataUrl?: string; // when asBase64 is true (data:image/png;base64,...)
  revisedPrompt?: string;
}

/**
 * Generate an image from a text prompt using gpt-image-1.
 * This uses the Images Generations endpoint and works in React Native.
 */
export async function generateImage(
  prompt: string,
  options: GenerateImageOptions = {}
): Promise<GeneratedImage> {
  const model = getImageModel();
  const size: ImageSize = options.size || '1024x1024';
  const asBase64 = options.asBase64 ?? false;

  try {
    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GPT_CONFIG.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt,
        size,
        n: 1,
        ...(asBase64 ? { response_format: 'b64_json' } : {}),
        ...(options.user ? { user: options.user } : {}),
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Images API error: ${response.status} ${text}`);
    }

    const data = await response.json();
    const item = data?.data?.[0];
    if (!item) {
      throw new Error('No image returned from API');
    }

    if (asBase64 && item.b64_json) {
      return {
        base64DataUrl: `data:image/png;base64,${item.b64_json}`,
        revisedPrompt: item.revised_prompt,
      };
    }

    return {
      url: item.url,
      revisedPrompt: item.revised_prompt,
    };
  } catch (error) {
    console.error('Error generating image:', error);
    throw error;
  }
}

export const imageGenerationService = { generateImage };






