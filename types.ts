
export enum VoiceType {
  MALE = 'Kore',
  FEMALE = 'Puck'
}

export interface BackgroundMusic {
  id: string;
  name: string;
  url: string;
}

export interface ProjectState {
  text: string;
  voice: VoiceType;
  voiceoverAudio: AudioBuffer | null;
  mixedAudio: AudioBuffer | null;
  selectedMusic: BackgroundMusic | null;
  images: string[]; // Base64 strings
}
