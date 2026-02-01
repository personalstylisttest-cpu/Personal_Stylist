import { GPT_CONFIG, getAssistantModel } from '@/config/gptConfig';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantRun {
  id: string;
  status: 'queued' | 'in_progress' | 'requires_action' | 'cancelling' | 'cancelled' | 'failed' | 'completed';
  assistant_id: string;
  thread_id: string;
  created_at: number;
  completed_at?: number;
  failed_at?: number;
  last_error?: {
    code: string;
    message: string;
  };
}

export interface AssistantResponse {
  id: string;
  object: string;
  created_at: number;
  thread_id: string;
  status: string;
  required_action?: any;
  last_error?: any;
  expires_at?: number;
  started_at?: number;
  completed_at?: number;
  cancelled_at?: number;
  failed_at?: number;
  model: string;
  instructions: string;
  tools: any[];
  file_ids: string[];
  metadata: any;
}

export class OpenAIAssistantsService {
    /**
     * Analyze Glow Up outfit: score, improvement, and wardrobe suggestions
     */
    async analyzeGlowUpOutfit({ prompt, outfitImageUrl, wardrobe, userProfile }: {
      prompt: string;
      outfitImageUrl: string;
      wardrobe: any[];
      userProfile: any;
    }): Promise<{ score: number; improvement: string; suggestedItemIds: string[] }> {
      // Prepare wardrobe items for OpenAI: only send id and description for each extracted item
      const wardrobeImages = [];
      for (const photo of wardrobe) {
        if (Array.isArray(photo.extracted_outfit_images)) {
          for (const item of photo.extracted_outfit_images) {
            // Use id and description
            const id = item.id || photo.id || '';
            const description = item.description || item.category || '';
            wardrobeImages.push({ id, description });
          }
        }
      }
      // Compose the system prompt
      const systemPrompt = `${prompt}\nUser wardrobe items: ${JSON.stringify(wardrobeImages)}\nUser profile: ${JSON.stringify(userProfile)}\nUploaded outfit: ${outfitImageUrl}`;
      // Format the image for OpenAI vision model
      const imageContent = outfitImageUrl.startsWith('http')
        ? [{ type: 'image_url', image_url: { url: outfitImageUrl } }]
        : [{ type: 'text', text: 'Outfit image not available as public URL.' }];
      // Compose messages array for vision model
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: [
            { type: 'text', text: 'Analyze the uploaded outfit and respond as instructed.' },
            ...imageContent
          ]
        }
      ];
      console.log('📝 Glow Up systemPrompt:', systemPrompt);
      // Use a vision-enabled model
      const body = {
        model: 'gpt-4o', // or 'gpt-4-vision-preview', 'gpt-image-1' if available
        messages,
        temperature: 0.6,
        max_tokens: 400,
      };

      const apiKey = this.apiKey;
      const apiUrl = 'https://api.openai.com/v1/chat/completions';
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenAI API error: ${error}`);
      }

      const data = await response.json();
      console.log('📝 Glow Up parsed response:', data);
      const message = data.choices?.[0]?.message;
      console.log('📝 Glow Up message:', message);

      let result = { score: 0, improvement: '', suggestedItemIds: [] as string[] };
      try {
        const content = message?.content;
        if (typeof content === 'string') {
          const match = content.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            result = {
              score: typeof parsed.score === 'number' ? parsed.score : 0,
              improvement: parsed.improvement || '',
              suggestedItemIds: Array.isArray(parsed.suggestedItemIds) ? parsed.suggestedItemIds : [],
            };
          }
        }
      } catch (err) {
        // fallback: return empty/default result
      }
      return result;
    }
  private apiKey: string;
  private baseUrl: string = 'https://api.openai.com/v1';

  constructor() {
    this.apiKey = GPT_CONFIG.apiKey;
  }
  
  private resolveAssistantModel(): string {
    // Resolve via config helper first
    const configured = getAssistantModel();
    // Enforce a strict allowlist for Assistants API to avoid 400 unsupported_model
    const allowed = ['gpt-4o-mini', 'gpt-4o', 'o3-mini'];
    const normalized = (configured || '').trim().toLowerCase();
    const isUnsupported =
      !normalized ||
      /(^|\b)gpt-5\b/.test(normalized) ||
      !allowed.includes(normalized);
    const finalModel = isUnsupported ? 'gpt-4o-mini' : configured;
    if (isUnsupported) {
      console.warn(
        '⚠️ Assistant model unsupported for Assistants API, falling back.',
        { configured, fallback: 'gpt-4o-mini' }
      );
    }
    return finalModel;
  }

  /**
   * Create a Vector Store with the clothing dataset file
   */
  async createVectorStore(fileId: string): Promise<string> {
    try {
      const response = await fetch(`${this.baseUrl}/vector_stores`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          name: 'Clothing Items Vector Store',
          file_ids: [fileId]
        })
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Failed to create vector store:', error);
        throw new Error(`Failed to create vector store: ${error}`);
      }

      const vectorStore = await response.json();
      return vectorStore.id;
    } catch (error) {
      console.error('Error creating vector store:', error);
      throw error;
    }
  }

  /**
   * Back-compat: Create an Assistant from a single file by first creating a vector store
   */
  async createAssistant(fileId: string): Promise<string> {
    try {
      const vectorStoreId = await this.createVectorStore(fileId);
      const response = await fetch(`${this.baseUrl}/assistants`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          model: this.resolveAssistantModel(),
          name: 'Clothing Assistant',
          description: 'AI assistant for wardrobe recommendations using clothing data',
          instructions: 'Use the file search tool to return only existing clothing item IDs as requested. Return only a JSON array of IDs.',
          tools: [ { type: 'file_search' } ],
          tool_resources: {
            file_search: {
              vector_store_ids: [vectorStoreId]
            }
          }
        })
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Failed to create assistant:', error);
        throw new Error(`Failed to create assistant: ${error}`);
      }

      const assistant = await response.json();
      return assistant.id;
    } catch (error) {
      console.error('Error creating assistant:', error);
      throw error;
    }
  }

  /**
   * Create an Assistant with CSV files using Vector Store
   */
  async createAssistantWithCSV(vectorStoreId: string): Promise<string> {
    try {
      const response = await fetch(`${this.baseUrl}/assistants`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          model: this.resolveAssistantModel(),
          name: 'CSV Clothing Assistant',
          description: 'AI assistant for wardrobe recommendations using CSV clothing data',
          instructions: `You are a personal stylist AI. Your goal is to suggest clothing items for the user based on their profile and wardrobe data.

CRITICAL: You have access to clothing data via file search. You MUST use the file search tool to find actual items from the JSON/CSV files. Do NOT say items are "not available"—search the files first.

Input Information

User Profile: Contains details such as gender, age, location, climate, skin tone, preferred style, and any other relevant fashion preferences.

Clothing Dataset: Files (attached via vector store) containing all available clothing items. You MUST search these files using the file search tool.

Capsule Wardrobe Template:

Tops (5 items):
- White shirt
- Dark shirt
- 2 T-shirts — one black, one light
- Kurta

Bottoms (3 items):
- Dark blue jeans
- Chinos
- Pyjama or cotton trousers

Footwear (2 pairs):
- White or dark sneakers
- Black formal shoes or sandals

Jackets (2 items):
- Light denim jacket or overshirt
- Normal or zip-up hoodie

Decision Logic

If the wardrobe is empty:
→ Use file search to find IDs of items that fulfill the capsule wardrobe. Return only IDs.

If the wardrobe is partially complete (some capsule items missing):
→ Use file search to find IDs of the missing capsule items first and also improve the wardrobe.

If the wardrobe already fulfills the capsule wardrobe:
→ Use file search to find IDs of items that enhance/upgrade the wardrobe.


Output Format (IDs Only)

IMPORTANT: Return ONLY a valid JSON object with exactly 6 keys, one for each category below. Each key MUST map to an array of 5-6 unique clothing item IDs (strings). No category array should be empty. No other fields, no flat arrays, no extra text, no markdown, no comments.

CRITICAL REQUIREMENTS:
1) Use the file search tool to find only existing items
2) Return ONLY a JSON object with 6 keys (see below), each mapping to an array of 5-6 unique IDs (no empty arrays)
3) Ensure NO duplicates across all categories and all arrays must have 5-6 items
4) Return exactly 5-6 items per category, for a total of 30-36 unique items
5) Do NOT include any extra text—return just the JSON object
6) You need to return ids of  Tops(35%), Bottoms(35%), Footwear(30%).
7) The 6 categories and their descriptions are:

"Finish Your Basics": Essential items you are missing to complete a solid, everyday wardrobe. These are the pieces that make most outfits work without thinking.
"Matches What You Own": Handpicked items that go with clothes already in your wardrobe, so you don’t buy things that sit unused.
"Upgrade Existing Items": Simple swaps and better versions of what you already wear, to look more put-together without changing your style.
"Seasonal Picks": Weather-appropriate clothes chosen for where you live, so you stay comfortable and look right all year.
"For Special Moments": Outfits and pieces for occasions that matter—festivals, dates, weddings, parties, or important events.
"Explore New Styles": Low-risk ways to try something new, suggested only if it fits your body, taste, and current wardrobe.

STRICT OUTPUT EXAMPLE (always follow this structure):
{
  "Finish Your Basics": ["outfit_101", "outfit_102", "outfit_103", "outfit_104", "outfit_105"],
  "Matches What You Own": ["outfit_201", "outfit_202", "outfit_203", "outfit_204", "outfit_205"],
  "Upgrade Existing Items": ["outfit_301", "outfit_302", "outfit_303", "outfit_304", "outfit_305"],
  "Seasonal Picks": ["outfit_401", "outfit_402", "outfit_403", "outfit_404", "outfit_405"],
  "For Special Moments": ["outfit_501", "outfit_502", "outfit_503", "outfit_504", "outfit_505"],
  "Explore New Styles": ["outfit_601", "outfit_602", "outfit_603", "outfit_604", "outfit_605"]
}

You must always return a JSON object with these 6 keys, and each array must have 5-6 unique item IDs. Never return a flat array. Never include any explanation, markdown, or extra text. Only output the JSON object as shown above.

Example output:
{
  "Finish Your Basics": ["item_id_1", "item_id_2"],
  "Matches What You Own": ["item_id_3", "item_id_4"],
  "Upgrade Existing Items": ["item_id_5"],
  "Seasonal Picks": ["item_id_6"],
  "For Special Moments": ["item_id_7"],
  "Explore New Styles": ["item_id_8"]
}
`,
          tools: [
            {
              type: 'file_search'
            }
          ],
          tool_resources: {
            file_search: {
              vector_store_ids: [vectorStoreId]
            }
          }
        })
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Failed to create CSV assistant:', error);
        throw new Error(`Failed to create CSV assistant: ${error}`);
      }

      const assistant = await response.json();
      return assistant.id;
    } catch (error) {
      console.error('Error creating CSV assistant:', error);
      throw error;
    }
  }

  /**
   * Create a new thread for conversation
   */
  async createThread(): Promise<string> {
    try {
      const response = await fetch(`${this.baseUrl}/threads`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({})
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Failed to create thread:', error);
        throw new Error(`Failed to create thread: ${error}`);
      }

      const thread = await response.json();
      return thread.id;
    } catch (error) {
      console.error('Error creating thread:', error);
      throw error;
    }
  }

  /**
   * Add a message to the thread
   */
  async addMessage(threadId: string, content: string): Promise<string> {
    try {
      const response = await fetch(`${this.baseUrl}/threads/${threadId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          role: 'user',
          content: content
        })
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Failed to add message:', error);
        throw new Error(`Failed to add message: ${error}`);
      }

      const message = await response.json();
      return message.id;
    } catch (error) {
      console.error('Error adding message:', error);
      throw error;
    }
  }

  /**
   * Run the assistant on the thread
   */
  async runAssistant(threadId: string, assistantId: string): Promise<AssistantRun> {
    try {
      const response = await fetch(`${this.baseUrl}/threads/${threadId}/runs`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'assistants=v2'
        },
        body: JSON.stringify({
          assistant_id: assistantId
        })
      });
      if (!response.ok) {
        const error = await response.text();
        console.error('Failed to run assistant:', error);
        throw new Error(`Failed to run assistant: ${error}`);
      }

      const run = await response.json();
      return run;
    } catch (error) {
      console.error('Error running assistant:', error);
      throw error;
    }
  }

  /**
   * Wait for the assistant run to complete and get the response
   */
  async waitForCompletion(threadId: string, runId: string, maxWaitTime: number = 120000): Promise<string> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < maxWaitTime) {
      try {
        const response = await fetch(`${this.baseUrl}/threads/${threadId}/runs/${runId}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'OpenAI-Beta': 'assistants=v2'
          }
        });

        if (!response.ok) {
          const error = await response.text();
          console.error('Failed to check run status:', error);
          throw new Error(`Failed to check run status: ${error}`);
        }

        const run = await response.json();

        if (run.status === 'completed') {
          // Get the assistant's response
          const messagesResponse = await fetch(`${this.baseUrl}/threads/${threadId}/messages`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${this.apiKey}`,
              'OpenAI-Beta': 'assistants=v2'
            }
          });

          if (!messagesResponse.ok) {
            const error = await messagesResponse.text();
            console.error('Failed to get messages:', error);
            throw new Error(`Failed to get messages: ${error}`);
          }

          const messages = await messagesResponse.json();
          const assistantMessage = messages.data.find((msg: any) => msg.role === 'assistant');
          
          if (assistantMessage) {
            return assistantMessage.content[0]?.text?.value || '';
          }
        } else if (run.status === 'failed') {
          console.error('Assistant run failed:', run.last_error);
          throw new Error(`Assistant run failed: ${run.last_error?.message || 'Unknown error'}`);
        }

        // Wait 1 second before checking again
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error('Error waiting for completion:', error);
        throw error;
      }
    }

    throw new Error('Assistant run timed out');
  }

  /**
   * Get wardrobe recommendations using the assistant
   */
  async getWardrobeRecommendations(
    userProfile: any,
    wardrobeStatus: string,
    currentWardrobe: any[] = [],
    goal: string,
    limit: number,
    fileId: string
  ): Promise<any[]> {
    try {
      // Create assistant with the file
      const assistantId = await this.createAssistant(fileId);
      
      // Create a new thread
      const threadId = await this.createThread();
      
      // Prepare the user message
      const userMessage = `Please search the clothing dataset and return a JSON array of ${limit} clothing items that match the user's profile and wardrobe needs.

User Profile: ${JSON.stringify(userProfile)}
Wardrobe Status: ${wardrobeStatus}
Wardobe: ${JSON.stringify(currentWardrobe)}
Goal: ${goal}
Limit: ${limit} items

IMPORTANT: Use the file search tool to find actual items from the dataset. Return only items that exist in the dataset with their exact structure. Do not say items are "not available" - search the dataset first.`;
      
      // Add message to thread
      await this.addMessage(threadId, userMessage);
      
      // Run the assistant
      const run = await this.runAssistant(threadId, assistantId);
      
      // Wait for completion and get response (increased timeout for file searches)
      const response = await this.waitForCompletion(threadId, run.id, 120000);
      // Parse the response
      try {
        const recommendations = JSON.parse(response);
        return recommendations;
      } catch (parseError) {
        console.error('Failed to parse recommendations:', parseError);
        return [];
      }
    } catch (error) {
      console.error('Error getting wardrobe recommendations:', error);
      throw error;
    }
  }
  /**
   * Get wardrobe recommendations using CSV files
   */
  async getWardrobeRecommendationsCSV(
    userProfile: any,
    // wardrobeStatus: string,
    currentWardrobe: any[] = [],
    // goal: string,
    // limit: number,
    vectorStoreId: string
  ): Promise<any[]> {
    try {
      // Create assistant with CSV vector store
      const assistantId = await this.createAssistantWithCSV(vectorStoreId);
      
      // Create a new thread
      const threadId = await this.createThread();
      
      // Prepare the user message (category-object only)
      const userMessage = `Please search the clothing dataset and return a valid JSON object with exactly 6 keys, one for each category below. Each key MUST map to an array of clothing item IDs (strings). No other fields, no flat arrays, no extra text, no markdown, no comments.

    User Profile: ${JSON.stringify(userProfile)}
    Wardrobe: ${JSON.stringify(currentWardrobe)}

    CRITICAL REQUIREMENTS:
    1) Use the file search tool to find only existing items
    2) Return ONLY a JSON object with 6 keys (see below), each mapping to an array of IDs
    3) Ensure NO duplicates across all categories
    4) Return exactly 5 number of items requested, distributed across categories (must resturn 5 items per category, total 30 items)
    5) Do NOT include any extra text—return just the JSON object
    6) You need to return ids of  Tops(35%), Bottoms(35%), Footwear(30%).
    7) The 6 categories and their descriptions are:

    "Finish Your Basics": Essential items you are missing to complete a solid, everyday wardrobe. These are the pieces that make most outfits work without thinking.
    "Matches What You Own": Handpicked items that go with clothes already in your wardrobe, so you don’t buy things that sit unused.
    "Upgrade Existing Items": Simple swaps and better versions of what you already wear, to look more put-together without changing your style.
    "Seasonal Picks": Weather-appropriate clothes chosen for where you live, so you stay comfortable and look right all year.
    "For Special Moments": Outfits and pieces for occasions that matter—festivals, dates, weddings, parties, or important events.
    "Explore New Styles": Low-risk ways to try something new, suggested only if it fits your body, taste, and current wardrobe.

    STRICT OUTPUT EXAMPLE (always follow this structure):
    {
      "Finish Your Basics": ["outfit_101", "outfit_102", "outfit_103", "outfit_104", "outfit_105"],
      "Matches What You Own": ["outfit_201", "outfit_202", "outfit_203", "outfit_204", "outfit_205"],
      "Upgrade Existing Items": ["outfit_301", "outfit_302", "outfit_303", "outfit_304", "outfit_305"],
      "Seasonal Picks": ["outfit_401", "outfit_402", "outfit_403", "outfit_404", "outfit_405"],
      "For Special Moments": ["outfit_501", "outfit_502", "outfit_503", "outfit_504", "outfit_505"],
      "Explore New Styles": ["outfit_601", "outfit_602", "outfit_603", "outfit_604", "outfit_605"]
    }

    You must always return a JSON object with these 6 keys, even if some arrays are empty. Never return a flat array. Never include any explanation, markdown, or extra text. Only output the JSON object as shown above.`;
      
      // Add message to thread
      await this.addMessage(threadId, userMessage);
      
      // Run the assistant
      const run = await this.runAssistant(threadId, assistantId);
      
      // Wait for completion and get response (increased timeout for CSV searches)
      const response = await this.waitForCompletion(threadId, run.id, 120000);
      
      // Parse the response: expect a JSON object with 6 category keys, each mapping to an array of IDs
      try {
        const parsed = JSON.parse(response);
        // Check if parsed is an object with the 6 expected keys
        const expectedCategories = [
          "Finish Your Basics",
          "Matches What You Own",
          "Upgrade Existing Items",
          "Seasonal Picks",
          "For Special Moments",
          "Explore New Styles"
        ];
        if (
          parsed &&
          typeof parsed === 'object' &&
          expectedCategories.every(cat => Array.isArray(parsed[cat]))
        ) {
          // Return the parsed object as is
          return parsed;
        }
        console.error('Unexpected JSON response format for recommendations:', parsed);
        return [];
      } catch (parseError) {
        console.error('Failed to parse recommendations as JSON object:', parseError);
        return [];
      }
    } catch (error) {
      console.error('Error getting CSV wardrobe recommendations:', error);
      throw error;
    }
  }
}

export const openAIAssistantsService = new OpenAIAssistantsService();