
import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceType } from "../types";

// Helper function to generate TTS audio using Gemini
export const generateTTS = async (text: string, voice: VoiceType): Promise<Uint8Array> => {
  // Inicializa com a chave do ambiente (que pode vir do diálogo de seleção)
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Diga com entusiasmo publicitário: ${text}` }] }],
      config: {
        // Correctly using Modality enum from @google/genai
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("Falha ao gerar áudio: Resposta vazia");
    }

    return decodeBase64(base64Audio);
  } catch (error: any) {
    console.error("Erro na API Gemini TTS:", error);
    // Repassa o erro com mensagem clara se for permissão
    if (error.message?.includes("403") || error.message?.toLowerCase().includes("permission")) {
      throw new Error("Permissão Negada: É necessário configurar uma chave API com faturamento ativado.");
    }
    throw error;
  }
};

function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
