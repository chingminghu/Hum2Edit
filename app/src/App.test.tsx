// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn() }));
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('editing workflow', () => {
  it('loads a demo, selects bars, previews a mock transcription and compares the result', async () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByText(/試試範例樂曲/));
    expect(screen.getByText(/Morning Sketch/)).toBeTruthy();
    const canvas = screen.getByLabelText('MIDI 鋼琴捲軸，拖曳小節標尺選取範圍');
    fireEvent.pointerDown(canvas, { clientX: 120, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 220, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    expect(screen.getByText(/已選取第/)).toBeTruthy();
    fireEvent.click(screen.getByText(/為這段加入哼唱/));
    const audioInput = container.querySelector('input[accept="audio/*"]') as HTMLInputElement;
    fireEvent.change(audioInput, { target: { files: [new File(['audio'], 'hum.wav', { type: 'audio/wav' })] } });
    fireEvent.click(screen.getByRole('button', { name: /轉換成 MIDI/ }));
    await waitFor(() => expect(screen.getByText('模擬轉譜')).toBeTruthy());
    fireEvent.click(screen.getByText(/使用這段旋律/));
    await waitFor(() => expect(screen.getByText('模擬編輯結果')).toBeTruthy());
    fireEvent.click(screen.getByText('接受修改 ✓'));
    expect(screen.getByText('已接受的編輯版本')).toBeTruthy();
    fireEvent.click(screen.getByText('復原上次修改'));
    expect(screen.getByText('復原後的版本')).toBeTruthy();
  });
});
