
export async function mixAudio(
  voiceBuffer: AudioBuffer,
  musicUrl: string,
  audioCtx: AudioContext,
  musicVolume: number = 0.45
): Promise<AudioBuffer> {
  if (!musicUrl) return voiceBuffer;

  try {
    const response = await fetch(musicUrl, { mode: 'cors' });
    if (!response.ok) throw new Error("Erro de rede");
    
    const arrayBuffer = await response.arrayBuffer();
    const musicBuffer = await audioCtx.decodeAudioData(arrayBuffer);

    const duration = voiceBuffer.duration;
    const sampleRate = audioCtx.sampleRate;
    const offlineCtx = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);

    const voiceSource = offlineCtx.createBufferSource();
    voiceSource.buffer = voiceBuffer;
    voiceSource.connect(offlineCtx.destination);

    const musicSource = offlineCtx.createBufferSource();
    musicSource.buffer = musicBuffer;
    musicSource.loop = true;

    const musicGain = offlineCtx.createGain();
    musicGain.gain.value = musicVolume;

    musicSource.connect(musicGain);
    musicGain.connect(offlineCtx.destination);

    voiceSource.start(0);
    musicSource.start(0);

    return await offlineCtx.startRendering();
  } catch (error) {
    console.error("Erro na mixagem:", error);
    return voiceBuffer; // Se falhar a música, mantém pelo menos a voz
  }
}

export function playBuffer(buffer: AudioBuffer, ctx: AudioContext): AudioBufferSourceNode {
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  return source;
}
