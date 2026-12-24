export interface Note { pitch: number; start: number; end: number; velocity: number; track: number; channel: number }
export interface ProgramChange { tick: number; channel: number; program: number }
export interface BankSelect { tick: number; channel: number; controller: number; value: number }
export interface PitchBend { tick: number; channel: number; value: number }
export interface Tempo { tick: number; us: number }
export interface Signature { tick: number; numerator: number; denominator: number }
export interface Bar { start: number; end: number }
export interface Midi { ppq: number; notes: Note[]; programs?: ProgramChange[]; banks?: BankSelect[]; controls?: BankSelect[]; bends?: PitchBend[]; tempos: Tempo[]; signatures: Signature[]; maxTick: number; trackCount: number; trackNames?: string[]; bars: Bar[]; transcriptionModel?: string }
/** Zero-based, half-open bar interval. */
export interface BarRange { start: number; end: number }
