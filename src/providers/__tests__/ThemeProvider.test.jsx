import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../ThemeProvider';

describe('ThemeProvider', () => {
  afterEach(() => vi.restoreAllMocks());

  it('still shows the site when the browser blocks storage', () => {
    const block = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(block);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(block);
    render(<ThemeProvider>Page</ThemeProvider>);
    expect(screen.getByText('Page')).toBeInTheDocument();
  });
});
