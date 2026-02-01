// GPT client wrapper with real API integration
import { GPT_CONFIG, isGptEnabled } from '@/config/gptConfig';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export async function gptChat(
  messages: ChatMessage[],
  options?: { model?: string; json?: boolean }
): Promise<string> {
  if (!isGptEnabled()) {
    // Fallback when GPT is disabled
    const text = messages[messages.length - 1]?.content || '';
    if (/office party|outfit|dress|wear|clothes|recommend|suggest/i.test(text)) {
      return 'I\'d love to help with outfit suggestions! For your office party, consider wearing a formal shirt with tailored trousers and dress shoes. You can visit the wardrobe section to build your collection for better recommendations.';
    }
    if (/color|skin|fashion|style/i.test(text)) {
      return 'I\'m here to help with fashion advice! Based on your profile, classic styles work well. You can ask me about colors, styling tips, or outfit suggestions.';
    }
    return 'I only help with fashion and outfit questions! Ask me about clothes, styling, or what to wear.';
  }

  try {
    const config = GPT_CONFIG;
    const chosenModel = (() => {
      const requested = options?.model || config.model;
      // Guard against unsupported models (e.g., "gpt-5") for Chat Completions
      if (!requested || /(^|\b)gpt-5\b/i.test(requested)) {
        return 'gpt-4o-mini';
      }
      return requested;
    })();
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: chosenModel,
        messages: messages,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        ...(options?.json && { response_format: { type: 'json_object' } }),
      }),
    });
    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  } catch (error) {
    console.error('GPT API call failed:', error);
    // Fallback response
    const text = messages[messages.length - 1]?.content || '';
    if (/capsule|wardrobe|recommend|outfit|suggest/i.test(text)) {
      return JSON.stringify({ recommendations: [] });
    }
    return 'I am here to help with outfits and wardrobe suggestions.';
  }
}


