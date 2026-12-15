import { mockEdit, mockHum } from './midi.js';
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
