// GPT-powered chatbot service for Home screen
// GPT-powered chatbot service for Home screen
// GPT-powered chatbot service for Home screen
import { UserProfile, ClothingItem } from '@/types';
import { gptChat } from './gptClient';
import { clothingService, wardrobePhotoService } from './database';
import { SKIN_SHADES } from '@/data/skinShades';

export interface ChatbotResponse {
  text: string;
  suggestions?: ClothingItem[];
  fashionTip?: {
    category: string;
    tip: string;
    explanation: string;
  };
  outfitSuggestion?: {
    occasion: string;
    items: string[];
    tips: string[];
  };
  type?: 'wardrobe_suggestion' | 'database_suggestion' | 'fashion_advice' | 'outfit_guide' | 'general';
}

export class GptChatbotService {
  /**
   * Formats previous chat messages for OpenAI prompt context.
   * @param previousMessages Array of previous messages (oldest first)
   * @returns String to prepend to user prompt
   */
  static formatPreviousMessages(previousMessages: { isUser: boolean, text: string }[]): string {
    if (!previousMessages || previousMessages.length === 0) return '';
    let formatted = 'Previous conversation:';
    previousMessages.forEach(msg => {
      formatted += `\n${msg.isUser ? 'User' : 'Assistant'}: ${msg.text}`;
    });
    formatted += '\n';
    return formatted;
  }
  static async processMessage(
    message: string,
    profile: UserProfile,
    wardrobe: string[],
    feedback: any[],
    previousMessages?: { isUser: boolean, text: string }[]
  ): Promise<ChatbotResponse> {
    try {
      // Get wardrobe items
      const allItems = await clothingService.getClothingItems(200);
      let wardrobeItems = allItems.filter(item => wardrobe.includes(item.id));

      // Fallback: if wardrobe mapping is empty, try to use extracted items from uploaded photos
      if ((!wardrobe || wardrobe.length === 0 || wardrobeItems.length === 0) && profile?.id) {
        try {
          const photos = await wardrobePhotoService.getPhotosByUserId(profile.id);
          const extractedItems: any[] = [];
          photos.forEach((p: any) => {
            const itemsFromPhoto = (p.extracted_outfit_images || p.extracted_tags?.extracted_items || []);
            itemsFromPhoto.forEach((ex: any, idx: number) => {
              extractedItems.push({
                id: `photo_${p.id}_${idx}`,
                brand: ex.brand || 'from photo',
                category: ex.category || (ex.item && ex.item.category) || 'dress',
                style: ex.style || 'casual',
                color: ex.color || (ex.item && ex.item.color) || 'unknown',
                price: ex.price || 0,
                fit: ex.fit || 'regular',
                occasions: ex.occasions || [],
                images: [ex.image_url || p.photo_url],
              });
            });
          });

          if (extractedItems.length > 0) {
            wardrobeItems = extractedItems as any[];
          }
        } catch (err) {
          console.warn('Could not load wardrobe photos fallback:', err);
        }
      }

      const systemPrompt = {
        role: 'system' as const,
          content: `You are a personal stylist. Keep your responses short and conversational, like chatting with a friend.

       First, analyze the user's message (userMessage).

       Important: The frontend will pass a 'wardrobe' array in the user prompt. Each wardrobe element includes an 'id' and 'extracted_tags.parts_summary' (a short parts/colour/style summary taken from 'user_wardrobe_photos'). Use these summaries to reason about items — do NOT invent new wardrobe items.

       Behavior rules:
       - If the message is a general question about dressing, reply concisely using your styling knowledge while keeping the user's 'profile' data in mind.
       - If the user requests an outfit suggestion, always check the provided 'wardrobe' first and try to build the best outfit from those items for the occasion and user preferences (from 'userMessage' and 'profile').
       - If the wardrobe is not empty, always return the closest best outfit combination available from the wardrobe — even when there are very few items. Do not decline because the wardrobe is small.
       - When you find a suitable outfit, present a short, polite suggestion message (slightly more formal for the final outfit recommendation), and then provide only the list of item 'id's you are recommending in a JSON array (see format below). The frontend will fetch base64 images from 'user_wardrobe_photos' by those ids and display them (see WardrobeScreenReveal.tsx for reference).
       - If you don't find a fully suitable outfit, suggest the closest best combination from the wardrobe and politely tell the user they can visit the wardrobe section to improve options.
       - If the wardrobe is empty, respond formally with actionable guidance: suggest what types of items would suit the occasion and ask the user to add photos to the wardrobe so future suggestions can be more precise.
       - If the message is unrelated to dressing, politely ask the user to send a dressing-related question.

       Output requirements (must follow exactly):
       1) Begin with a short conversational or slightly formal suggestion message (1-3 short sentences).
       2) Append a JSON object exactly in this form (no extra fields):
         {"suggestedItems": ["id1(top)","id2(bottom)","id3(shoe)"]}

       Notes for the model implementer: The 'wardrobe' items in the user prompt will include 'id' and 'extracted_tags.parts_summary'. When choosing items, only output 'id' strings in 'suggestedItems'. The frontend will map those ids to base64 strings from 'user_wardrobe_photos' and render them. Use 'WardrobeScreenReveal.tsx' implementation as guidance for how images are displayed.

       Keep replies concise and focused on the user's request.`
      };

      // Format previous messages for context
      let previousContext = '';
      if (previousMessages && previousMessages.length > 0) {
        previousContext = GptChatbotService.formatPreviousMessages(previousMessages);
      }

      const userPrompt = {
        role: 'user' as const,
        content:
          previousContext +
          JSON.stringify({
            userMessage: message,
            profile: {
              preferredStyles: profile.preferredStyles,
              size: profile.size,
              budget: profile.budget,
              gender: profile.gender,
              climate: profile.climate,
              bodyType: profile.bodyType,
              skinShade: profile.skinShadeKey,
              skinShadeDetails: profile.skinShadeKey ? SKIN_SHADES[profile.skinShadeKey] : null,
              location: profile.location,
              age: profile.age,
            },
            wardrobe: wardrobeItems.map(item => ({
              id: item.id,
              brand: item.brand,
              category: item.category,
              style: item.style,
              color: item.color,
              price: item.price,
              fit: item.fit,
              occasions: item.occasions
            }))
          })
      };

      // Console log the prompts for debugging

      const response = await gptChat([systemPrompt, userPrompt], { json: false });

      // Try to extract the JSON object {"suggestedItems": [...]} at the end of the response
      let cleanResponse = response;
      let suggestedIds: string[] = [];
      try {
        const jsonRegex = /\{"suggestedItems"\s*:\s*\[[\s\S]*?\]\s*\}\s*$/;
        const jsonMatch = response.match(jsonRegex);
        if (jsonMatch && jsonMatch[0]) {
          const jsonStr = jsonMatch[0];
          try {
            const parsed = JSON.parse(jsonStr);
            if (Array.isArray(parsed.suggestedItems)) suggestedIds = parsed.suggestedItems;
          } catch (err) {
            console.warn('Could not parse suggestedItems JSON:', err);
          }
          cleanResponse = response.replace(jsonRegex, '').trim();
        }
      } catch (error) {
        console.warn('Could not extract suggestedItems JSON:', error);
      }

      // Fetch extracted images for suggested ids (if any)
      const fetchedSuggestions: any[] = [];
      if (suggestedIds.length > 0) {
        for (const sid of suggestedIds) {
          try {
            const extracted = await wardrobePhotoService.getExtractedItemByCompositeId(sid);
            if (extracted) {
              // prefer cropped_url (stored as `cropped_url` in extracted_outfit_images)
              let image = extracted.cropped_url || extracted.image_url || extracted.extracted_image_url || null || extracted.image_url;
              // If the image is a raw base64 string without data URI prefix, add a sensible default prefix.
              if (image && typeof image === 'string' && !image.startsWith('data:')) {
                // Avoid double-prefixing if it's already a base64 chunk with 'base64,' inside
                if (/^data:/.test(image) === false) {
                  // If it already contains 'base64,' somewhere, assume it's a data URI missing the scheme
                  if (image.includes('base64,')) {
                    image = 'data:image/png;' + image.substring(image.indexOf('base64,'));
                  } else {
                    image = `data:image/png;base64,${image}`;
                  }
                }
              }
              fetchedSuggestions.push({
                id: sid,
                image,
                meta: extracted
              });
            } else {
              // If we couldn't resolve, still include id so frontend can try
              fetchedSuggestions.push({ id: sid, image: null, meta: null });
            }
          } catch (err) {
            console.warn('Error loading extracted item for', sid, err);
            fetchedSuggestions.push({ id: sid, image: null, meta: null });
          }
        }
      }

      return {
        text: cleanResponse || "I'm here to help with all your fashion questions!",
        suggestions: fetchedSuggestions as any,
        outfitSuggestion: {
          occasion: '',
          items: suggestedIds,
          tips: []
        },
        type: suggestedIds.length > 0 ? 'wardrobe_suggestion' : 'general'
      };

    } catch (error) {
      console.error('Error processing chatbot message:', error);
      return {
        text: "I'm having trouble processing your request right now. Please try again in a moment.",
        type: 'general'
      };
    }
  }
}
