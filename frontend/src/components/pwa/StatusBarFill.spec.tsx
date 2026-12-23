import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusBarFill } from './StatusBarFill';

const setDevice = (userAgent: string, standalone: boolean) => {
  vi.stubGlobal('matchMedia', () => ({ matches: standalone, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
};
const strip = () => render(<StatusBarFill className="bg-night" />).container.querySelector('[data-status-bar-fill]');

describe('StatusBarFill', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('solo existe en la app instalada en iPhone', () => {
    setDevice('iPhone', true);
    expect(strip()?.className).toContain('bg-night');
  });
  it('no existe en Safari ni en Android', () => {
    setDevice('iPhone', false);
    expect(strip()).toBeNull();
    setDevice('Android', true);
    expect(strip()).toBeNull();
  });
});
