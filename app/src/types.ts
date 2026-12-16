export interface Note { pitch: number; start: number; end: number; velocity: number; track: number; channel: number }
export interface Tempo { tick: number; us: number }
export interface Signature { tick: number; numerator: number; denominator: number }
export interface Bar { start: number; end: number }
export interface Midi { ppq: number; notes: Note[]; tempos: Tempo[]; signatures: Signature[]; maxTick: number; trackCount: number; bars: Bar[]; transcriptionModel?: string }
/** Zero-based, half-open bar interval. */
export interface BarRange { start: number; end: number }
