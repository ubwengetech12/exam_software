import { GoogleGenAI, Type } from "@google/genai";
import { Question, QuestionType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function simulateAIGrading(examName: string, score: number, total: number) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-latest",
      contents: `The student took the exam "${examName}" and scored ${score} out of ${total}. Provide a short, encouraging feedback message (max 2 sentences) as an AI examiner.`,
    });
    return response.text || "Great job on completing the exam!";
  } catch (error) {
    console.error("AI Grading Error:", error);
    return "AI grading is currently unavailable, but your score has been recorded. Excellent effort!";
  }
}

export async function generateQuestionsFromAI(source: { type: 'pdf' | 'url' | 'text', data: string }): Promise<Question[]> {
  const prompt = source.type === 'url' 
    ? `Extract and generate 5 exam questions from this URL: ${source.data}.`
    : source.type === 'pdf'
    ? `Extract and generate 5 exam questions from this PDF content (provided as text/base64): ${source.data.substring(0, 2000)}...`
    : `Generate 5 exam questions based on this topic: ${source.data}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-latest",
      contents: `${prompt} Return the questions in a JSON array format. 
      Each question must have:
      - type: one of ['multiple_choice', 'short_answer', 'checkbox']
      - text: the question text
      - options: array of strings (for multiple_choice or checkbox)
      - correctAnswer: the correct answer string or array`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              text: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING }
            },
            required: ["type", "text"]
          }
        }
      }
    });

    const rawJson = response.text;
    const parsed = JSON.parse(rawJson);
    
    return parsed.map((q: any) => ({
      ...q,
      id: Math.random().toString(36).substr(2, 9),
      type: q.type as QuestionType
    }));
  } catch (error) {
    console.error("AI Question Generation Error:", error);
    throw error;
  }
}
