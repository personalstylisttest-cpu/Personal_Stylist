
// Trip suitcase recommendation: expects prompt and wardrobeDescriptions, returns { suitcaseIds, message }
export async function getTripSuitcaseRecommendation(prompt: string, wardrobeDescriptions: Array<{ id: string; description: string }>): Promise<{ suitcaseIds: string[]; message: string }> {
  try {
    // Compose messages for OpenAI
    const system = { role: 'system' as const, content: 'You are a personal stylist AI. Given a user\'s trip details and wardrobe, return a JSON with suitcase item ids and a message about what to buy. Format: { "suitcaseIds": [ids], "message": "You might need these - 1. Missing Essentials - ... 2. Upgrades - ..." }' };
    const user = { role: 'user' as const, content: prompt };
    // Use gptChat from gptClient
    const raw = await gptChat([system, user], { json: true });
    const parsed = JSON.parse(raw || '{}');
    // suitcaseIds: string[], message: string
    if (Array.isArray(parsed.suitcaseIds) && typeof parsed.message === 'string') {
      return { suitcaseIds: parsed.suitcaseIds, message: parsed.message };
    }
    // fallback: try to parse ids/message from other formats
    const ids = Array.isArray(parsed.ids) ? parsed.ids : [];
    const msg = parsed.message || '';
    return { suitcaseIds: ids, message: msg };
  } catch (e) {
    return { suitcaseIds: [], message: 'Could not get suitcase recommendation.' };
  }
}
/**
 * LEGACY GPT RECOMMENDER SERVICE
 * 
 * This service uses the older Chat Completions API as a fallback when the main
 * Assistants API (openAIAssistantsService) fails. It's kept for backward compatibility
 * but should not be used for new features.
 * 
 * Primary recommendation system: GptWardrobeService + openAIAssistantsService
 */

import { UserProfile, ClothingItem } from '@/types';
import { gptChat } from './gptClient';

type Ranked = { id: string; reason?: string; source?: 'wardrobe' | 'database' };

/**
 * LEGACY: Fallback recommendation function using Chat Completions API
 * Use GptWardrobeService.getWardrobeRecommendations() for new features
 */
export async function rankWithGpt(args: {
  profile: UserProfile;
  wardrobe: ClothingItem[];
  candidates: ClothingItem[];
  goal: 'home_suggestion' | 'wardrobe_capsule' | 'shop_search';
}): Promise<Ranked[]> {
  const { profile, wardrobe, candidates, goal } = args;

  const system = {
    role: 'system' as const,
    content:
      'You are a personal stylist AI. Your goal is to suggest clothing items for the user based on their profile and wardrobe data.\\n\\nCRITICAL: You have access to clothing data via file search. You MUST use the file search tool to find actual items from the JSON/CSV files. Do NOT say items are \\\"not available\\\"—search the files first.\\n\\nInput Information\\n\\nUser Profile: Contains details such as gender, age, location, climate, skin tone, preferred style, and any other relevant fashion preferences.\\n\\nClothing Dataset: Files (attached via vector store) containing all available clothing items. You MUST search these files using the file search tool.\\n\\nCapsule Wardrobe Template:\\n\\nTops (5 items):\\n- White shirt\\n- Dark shirt\\n- 2 T-shirts — one black, one light\\n- Kurta\\n\\nBottoms (3 items):\\n- Dark blue jeans\\n- Chinos\\n- Pyjama or cotton trousers\\n\\nFootwear (2 pairs):\\n- White or dark sneakers\\n- Black formal shoes or sandals\\n\\nJackets (2 items):\\n- Light denim jacket or overshirt\\n- Normal or zip-up hoodie\\n\\nDecision Logic\\n\\nIf the wardrobe is empty:\\n→ Use file search to find IDs of items that fulfill the capsule wardrobe. Return only IDs.\\n\\nIf the wardrobe is partially complete (some capsule items missing):\\n→ Use file search to find IDs of the missing capsule items first and also improve the wardrobe.\\n\\nIf the wardrobe already fulfills the capsule wardrobe:\\n→ Use file search to find IDs of items that enhance/upgrade the wardrobe.\\n\\nOutput Format (IDs Only)\\n\\nIMPORTANT: Return ONLY a JSON array of clothing item IDs (strings). No other fields.\\n\\nCRITICAL REQUIREMENTS:\\n1) Use the file search tool to find only existing items\\n2) Return ONLY IDs (array of strings), no other fields\\n3) Ensure NO duplicates\\n4) Return exactly the number of items requested by limit\\n5) Do NOT include any extra text—return just the JSON array\\n\\nExample:\\n[\\\"outfit_1\\\", \\\"outfit_2\\\", \\\"outfit_3\\\"]\",\n  \"tools\": [\n    {\n      \"type\": \"file_search\"\n    }\n  ],\n  \"tool_resources\": {\n    \"file_search\": {\n      \"vector_store_ids\": [\"{{vector_store_id}}\"]\n    }\n  }\n}'
  };

  // compact candidates
  const wards = wardrobe.slice(0, 50).map(i => ({ id: i.id, brand: i.brand, price: i.price, style: i.style, category: i.category, color: i.color, fit: i.fit }));
  const cands = candidates.slice(0, 150).map(i => ({ id: i.id, brand: i.brand, price: i.price, style: i.style, category: i.category, color: i.color, fit: i.fit }));

  const user = {
    role: 'user' as const,
    content: JSON.stringify({
      goal,
      profile: {
        preferred_styles: profile.preferredStyles,
        size: profile.size,
        budget: profile.budget,
        gender: profile.gender,
        climate: profile.climate,
        body_type: profile.bodyType,
        skin_shade: profile.skinShadeKey,
        location: profile.location,
        age: profile.age,
      },
      wardrobe: wards,
      candidates: cands,
    })
  };

  // Console log the prompts for debugging

  try {
    const raw = await gptChat([system, user], { json: true });
    const parsed = JSON.parse(raw || '{}');
    const recs: Ranked[] = (parsed?.recommendations || []).filter((r: any) => r && r.id);
    return recs.slice(0, 10);
  } catch (e) {
    return [];
  }
}


