import { describe, expect, it, vi } from 'vitest';
import { isWebGLAvailable } from './webgl';

describe('isWebGLAvailable', () => {
  it('is false when the browser has no WebGL (like jsdom)', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(isWebGLAvailable()).toBe(false);
  });
  it('is true when a context can be created', () => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({});
    expect(isWebGLAvailable()).toBe(true);
    vi.unstubAllGlobals();
  });
  it('is false if creating the context throws', () => {
    vi.spyOn(document, 'createElement').mockImplementation(() => {
      throw new Error('nope');
    });
    expect(isWebGLAvailable()).toBe(false);
  });
});
