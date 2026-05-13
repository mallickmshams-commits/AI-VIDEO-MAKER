import { GoogleGenAI, Modality, VideoGenerationReferenceType, GenerateContentResponse } from "@google/genai";

export enum VideoResolution {
  R720P = "720p",
  R1080P = "1080p",
  R4K = "4k"
}

export enum AspectRatio {
  A16_9 = "16:9",
  A9_16 = "9:16",
  A1_1 = "1:1"
}

export interface VideoProject {
  id: string;
  name: string;
  resolution: VideoResolution;
  aspectRatio: AspectRatio;
  clips: VideoClip[];
}

export interface VideoClip {
  id: string;
  type: 'ai-generated' | 'upload';
  src: string;
  thumbnail: string;
  duration: number;
  prompt?: string;
  startTime: number;
}

export class AIService {
  private static instance: AIService;
  
  private constructor() {}

  static getInstance() {
    if (!AIService.instance) {
      AIService.instance = new AIService();
    }
    return AIService.instance;
  }

  private async getAI() {
    return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  // Check if API key is selected for Veo/Lyria
  async ensureApiKey(): Promise<boolean> {
    if (typeof (window as any).aistudio?.hasSelectedApiKey !== 'function') return true;
    
    const hasKey = await (window as any).aistudio.hasSelectedApiKey();
    if (!hasKey) {
      await (window as any).aistudio.openSelectKey();
      return true; // Proceed assuming success per skill rules
    }
    return true;
  }

  async generateVideoFromText(prompt: string, resolution: VideoResolution, aspectRatio: AspectRatio) {
    await this.ensureApiKey();
    const ai = await this.getAI();
    
    const model = resolution === VideoResolution.R4K ? 'veo-3.1-generate-preview' : 'veo-3.1-lite-generate-preview';
    
    let operation = await ai.models.generateVideos({
      model,
      prompt,
      config: {
        numberOfVideos: 1,
        resolution: resolution as any,
        aspectRatio: aspectRatio as any
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({ operation });
    }

    const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!uri) throw new Error("Video generation failed");

    // Fetch with API key header
    const apiKey = (process.env.API_KEY || process.env.GEMINI_API_KEY) as string;
    const response = await fetch(uri, {
      headers: { 'x-goog-api-key': apiKey }
    });
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }

  async generateVideoFromImage(imageB64: string, prompt: string, resolution: VideoResolution, aspectRatio: AspectRatio) {
    await this.ensureApiKey();
    const ai = await this.getAI();
    
    const model = resolution === VideoResolution.R4K ? 'veo-3.1-generate-preview' : 'veo-3.1-lite-generate-preview';
    
    let operation = await ai.models.generateVideos({
      model,
      prompt,
      image: {
        imageBytes: imageB64,
        mimeType: 'image/png'
      },
      config: {
        numberOfVideos: 1,
        resolution: resolution as any,
        aspectRatio: aspectRatio as any
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({ operation });
    }

    const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!uri) throw new Error("Video generation failed");
    
    const apiKey = (process.env.API_KEY || process.env.GEMINI_API_KEY) as string;
    const response = await fetch(uri, { headers: { 'x-goog-api-key': apiKey } });
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }

  async generateMusic(prompt: string, durationSeconds: number = 30) {
    await this.ensureApiKey();
    const ai = await this.getAI();
    
    const model = durationSeconds <= 30 ? "lyria-3-clip-preview" : "lyria-3-pro-preview";
    const response = await ai.models.generateContentStream({
      model,
      contents: prompt,
    });

    let audioBase64 = "";
    let mimeType = "audio/wav";

    for await (const chunk of response) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (!audioBase64 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioBase64 += part.inlineData.data;
        }
      }
    }

    const binary = atob(audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    return URL.createObjectURL(blob);
  }

  async generateVoiceover(text: string, voice: 'Kore' | 'Puck' | 'Zephyr' = 'Kore') {
    const ai = await this.getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: `Say cheerfully: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("Voiceover generation failed");
    
    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "audio/mpeg" });
    return URL.createObjectURL(blob);
  }

  async generateSubtitles(videoDescription: string) {
    const ai = await this.getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Generate a list of 5-10 realistic subtitles for a video described as: "${videoDescription}". Format as an array of objects with 'time' (seconds) and 'text' properties.`,
      config: {
        responseMimeType: "application/json",
      }
    });

    try {
      return JSON.parse(response.text || '[]');
    } catch (e) {
      return [];
    }
  }
}
