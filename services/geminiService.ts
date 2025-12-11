import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Remedy, UserProfile } from "../types";

// Initialize Gemini AI
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Simple in-memory cache to prevent re-generating common ingredients (e.g. "Water", "Ginger")
const imageCache: Record<string, string> = {};

// --- Request Queue for Rate Limiting ---
class RequestQueue {
  private queue: (() => Promise<any>)[] = [];
  private isProcessing = false;
  // Increased delay to 4000ms (4 seconds) to stay safely within ~15 RPM limits for image generation
  private delayMs = 4000; 

  add<T>(task: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await task();
          resolve(result);
        } catch (e) {
          reject(e);
        }
      });
      this.process();
    });
  }

  private async process() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (task) {
        await task();
        // Wait before processing next item to avoid 429s
        await new Promise(r => setTimeout(r, this.delayMs));
      }
    }

    this.isProcessing = false;
  }
}

const imageGenQueue = new RequestQueue();
// ---------------------------------------

const remedySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "A professional, descriptive title (e.g., 'Anti-Inflammatory Turmeric Golden Milk').",
    },
    ailment: {
      type: Type.STRING,
      description: "The specific condition being treated.",
    },
    origin: {
        type: Type.STRING,
        description: "The specific tradition (e.g., 'Ayurvedic Clinical Tradition', 'Modern Naturopathy', 'TCM').",
    },
    description: {
      type: Type.STRING,
      description: "A clinical summary of the treatment plan.",
    },
    whyItWorks: {
      type: Type.STRING,
      description: "The biological mechanism. Mention active compounds if applicable (e.g., 'Curcumin in turmeric reduces inflammation markers...', 'Menthol in peppermint acts as a calcium channel blocker...').",
    },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          quantity: { type: Type.STRING, description: "Precise measurements (e.g. '1 tsp', '250ml')" },
          notes: { type: Type.STRING, description: "Specific type (e.g. 'Raw Manuka honey', 'Freshly grated ginger')" },
        },
        required: ["name", "quantity"],
      },
    },
    preparationSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Precise, step-by-step preparation instructions.",
    },
    applicationInstructions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Dosage and administration method.",
    },
    frequency: {
        type: Type.STRING,
        description: "Exact dosing schedule (e.g., 'Every 4 hours', 'Twice daily after meals')."
    },
    duration: {
      type: Type.STRING,
      description: "Recommended course duration.",
    },
    precautions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Specific contraindications (e.g. 'Not for use during pregnancy', 'May interact with blood thinners').",
    },
  },
  required: ["title", "ailment", "origin", "ingredients", "preparationSteps", "applicationInstructions", "precautions", "whyItWorks", "duration", "frequency"],
};

interface GenerateOptions {
    symptom: string;
    profile: UserProfile;
    pantryIngredients?: string; // If present, restrict to these
}

export const getNaturalRemedy = async ({ symptom, profile, pantryIngredients }: GenerateOptions): Promise<Remedy> => {
  try {
    // Construct Safety Context
    const conditions = [];
    if (profile.isPregnant) conditions.push("Patient is PREGNANT (Avoid emmenagogues/teratogens like Pennyroyal, Sage, high dose Parsley, etc.)");
    if (profile.hasHighBloodPressure) conditions.push("Patient has HIGH BLOOD PRESSURE (Avoid Licorice Root, excessive sodium, stimulants)");
    if (profile.hasDiabetes) conditions.push("Patient has DIABETES (Avoid high sugar/honey content, focus on glycemic control)");
    if (profile.hasHeartCondition) conditions.push("Patient has HEART CONDITION");
    if (profile.onBloodThinners) conditions.push("Patient is on BLOOD THINNERS (Avoid high Vitamin K, massive Turmeric doses, Gingko)");
    if (profile.allergies) conditions.push(`Patient has ALLERGIES to: ${profile.allergies}`);

    const safetyContext = conditions.length > 0 
        ? `CRITICAL PATIENT SAFETY PROFILE:\n${conditions.join('\n')}\nYOU MUST SCREEN ALL INGREDIENTS AGAINST THESE CONDITIONS. If a common remedy is unsafe, provide a safe alternative.` 
        : "Patient has no known major contraindications, but standard precautions apply.";

    // Construct Ingredient Context (Pantry Mode)
    const ingredientContext = pantryIngredients && pantryIngredients.trim().length > 0
        ? `STRICT INGREDIENT CONSTRAINT (PANTRY MODE):
           The user ONLY has access to the following ingredients: "${pantryIngredients}".
           You MAY also use basic staples: Water, Salt, Pepper, Ice, Hot Water.
           DO NOT suggest ingredients outside this list unless absolutely critical for safety. 
           If the provided ingredients are insufficient for a potent remedy, use the best possible combination of them + hydrotherapy (hot/cold compresses).`
        : `GROCERY FIRST RULE: 90% of the remedy should use ingredients available in a standard supermarket.`;

    const prompt = `
      You are a Clinical Naturopath and expert Herbalist.
      The user is describing their symptoms: "${symptom}".

      ${safetyContext}

      ${ingredientContext}

      Your task is to generate a highly realistic, effective, and evidence-based natural remedy.
      
      CRITICAL RULES FOR REALISM:
      1.  **NO PSEUDOSCIENCE**: Focus on **biochemistry**, **anti-inflammatory properties**, and **physiological effects**.
      2.  **MECHANISM OF ACTION**: In the 'whyItWorks' field, you MUST explain the biological reason.
      3.  **SAFETY FIRST**: If the symptom sounds like a medical emergency (Chest pain, coughing blood, numbness, severe trauma, vision loss), you MUST return a remedy titled "URGENT MEDICAL ATTENTION REQUIRED".
      4.  **PRECISE DOSAGE**: Never say "some ginger". Say "1 inch piece of fresh ginger, crushed". Accuracy is value.

      Tone: Professional, Clinical, Reassuring, Pragmatic.
    `;

    // Using gemini-3-pro-preview for advanced reasoning and medical/biological knowledge mapping
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", 
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: remedySchema,
        temperature: 0.2,
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("No content generated");
    }

    const data = JSON.parse(text) as Remedy;
    data.id = Date.now().toString(); 
    return data;

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("We couldn't formulate a clinical remedy. Please try again with more specific symptoms.");
  }
};

/**
 * Generates a realistic thumbnail image for an ingredient using Gemini Flash Image.
 * Uses a queue system with RETRY LOGIC to prevent 429 Rate Limit errors.
 */
export const generateIngredientImage = async (ingredientName: string): Promise<string | null> => {
    // 1. Check Cache
    const key = ingredientName.toLowerCase().trim();
    if (imageCache[key]) {
        return imageCache[key];
    }

    // 2. Queue the request
    return imageGenQueue.add(async () => {
        // Double check cache in case a previous queue item filled it
        if (imageCache[key]) return imageCache[key];

        const maxRetries = 3;
        let attempt = 0;

        while (attempt < maxRetries) {
            try {
                const response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash-image',
                    contents: {
                        parts: [
                            { 
                                text: `A professional, high-quality, studio photography close-up of ${ingredientName}, isolated on a white background, soft lighting, photorealistic, minimalist. The image should be clean and suitable for a medical app icon.` 
                            }
                        ]
                    }
                });

                // 3. Extract Base64 Data
                for (const part of response.candidates?.[0]?.content?.parts || []) {
                    if (part.inlineData) {
                        const base64Image = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                        // 4. Update Cache
                        imageCache[key] = base64Image;
                        return base64Image;
                    }
                }
                return null; // Successful response but no image data?
                
            } catch (error: any) {
                // Handle Rate Limits (429) with exponential backoff
                if (error.status === 429 || error.message?.includes('429')) {
                    attempt++;
                    console.warn(`Rate limit hit for ${ingredientName} (Attempt ${attempt}/${maxRetries}). Retrying...`);
                    
                    // Wait: 1s, 2s, 4s...
                    const waitTime = Math.pow(2, attempt) * 1000;
                    await new Promise(r => setTimeout(r, waitTime));
                    continue;
                }
                
                // Other errors: log and fail
                console.error("Ingredient Image Generation Failed:", error);
                return null;
            }
        }
        
        console.warn(`Max retries exceeded for ${ingredientName}.`);
        return null;
    });
};

/**
 * Contextual Chat with the AI Naturopath about a specific remedy.
 */
export const askRemedyQuestion = async (remedy: Remedy, userQuestion: string): Promise<string> => {
    try {
        const prompt = `
            You are a Clinical Naturopath answering a follow-up question about a specific remedy you prescribed.
            
            THE REMEDY CONTEXT:
            Title: ${remedy.title}
            Ailment: ${remedy.ailment}
            Ingredients: ${remedy.ingredients.map(i => `${i.quantity} ${i.name}`).join(', ')}
            Preparation: ${remedy.preparationSteps.join(' ')}
            Precautions: ${remedy.precautions.join(' ')}

            USER QUESTION: "${userQuestion}"

            INSTRUCTIONS:
            1. Answer briefly and directly (max 2-3 sentences).
            2. Be helpful and accommodating but stick to safety protocols.
            3. If they ask about substitutions, suggest safe ones.
            4. If they report severe side effects, advise stopping and seeking medical help.
        `;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        return response.text || "I apologize, I cannot answer that right now.";
    } catch (error) {
        console.error("Chat Error:", error);
        return "I'm having trouble connecting to the knowledge base. Please try again.";
    }
};