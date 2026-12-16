import { mockEdit, mockHum, parseMidi } from './midi.js';
import type { BarRange, Midi } from './types';

// Replace this adapter with the Python API when HumTrans and generation are ready.
export interface MusicService {
  transcribe(audio: Blob): Promise<Midi>;
  generate(source: Midi, range: BarRange, humming: Midi): Promise<Midi>;
}
const delay = () => new Promise<void>(resolve => setTimeout(resolve, 450));
export const mockService: MusicService = {
  async transcribe(_audio) { await delay(); return mockHum(); },
  async generate(source, range, _humming) { await delay(); return mockEdit(source, range); },
};

export const transcriptionMode = import.meta.env.VITE_HUMTRANS_MODE === 'remote' ? 'remote' : 'mock';
export const musicService: MusicService = {
  async transcribe(audio) {
    if (transcriptionMode === 'mock') return mockService.transcribe(audio);
    const data = new FormData();
    data.append('audio', audio, 'humming');
    const response = await fetch('/api/humming/transcribe', { method: 'POST', body: data });
    if (!response.ok) {
      let detail = `轉譜服務錯誤 (${response.status})`;
      try { const error = await response.json(); if (typeof error.detail === 'string') detail = error.detail; } catch { /* retain fallback */ }
      throw new Error(detail);
    }
    const midi = parseMidi(await response.arrayBuffer());
    midi.transcriptionModel = response.headers.get('X-Humtrans-Model') ?? undefined;
    return midi;
  },
  generate: mockService.generate,
};
