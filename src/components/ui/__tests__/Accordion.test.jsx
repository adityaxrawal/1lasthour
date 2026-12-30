import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Accordion } from '../Accordion';

const ITEMS = [
  { id: 'one', title: 'One', content: 'First answer' },
  { id: 'two', title: 'Two', content: 'Second answer' },
];

describe('Accordion', () => {
  it('keeps one answer open at a time and can close it', async () => {
    const user = userEvent.setup();
    render(<Accordion items={ITEMS} defaultOpenId="one" />);
    expect(screen.getByText('First answer')).toBeVisible();
    expect(screen.getByText('Second answer')).not.toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Two' }));
    expect(screen.getByText('First answer')).not.toBeVisible();
    expect(screen.getByText('Second answer')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Two' }));
    expect(screen.getByText('Second answer')).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Two' })).toHaveAttribute('aria-expanded', 'false');
  });
});
