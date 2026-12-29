import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STORAGE_KEY, useStudyGuideStore } from '../../store/studyGuideStore';

import { StudyGuidePage } from './StudyGuidePage';

vi.mock('@/components/layout/GlobalHeader', () => ({ GlobalHeader: () => null }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <StudyGuidePage />
    </MemoryRouter>
  );

const main = () => within(screen.getByRole('main'));
const finishButton = () => screen.getByRole('button', { name: "I've finished it" });

describe('StudyGuidePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 29, 10) });
    localStorage.clear();
    useStudyGuideStore.persist.rehydrate();
  });

  afterEach(() => vi.useRealTimers());

  it('opens with a full plan for a new student', () => {
    renderPage();
    expect(screen.getByRole('radio', { name: 'May 2027' })).toBeChecked();
    expect(screen.getByText('Almost there')).toBeInTheDocument();
    expect(main().getByRole('heading', { name: 'Quantitative Methods' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open this topic' })).toHaveAttribute(
      'href',
      '/cfa/level-1/quantitative-methods'
    );
  });

  it('updates and saves the plan as the student makes choices', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('radio', { name: 'Aug 2027' }));
    fireEvent.change(screen.getByRole('slider'), { target: { value: '20' } });
    await user.click(screen.getByRole('checkbox', { name: 'Economics finished' }));

    expect(screen.getByText('On track')).toBeInTheDocument();
    expect(screen.getByText('1 of 10 topics done')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).state).toEqual({
      examId: '2027-08',
      weeklyHours: 20,
      completedTopicIds: ['economics'],
    });
  });

  it('ticks only one topic on a double-click', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.dblClick(finishButton());
    expect(screen.getByText('1 of 10 topics done')).toBeInTheDocument();
  });

  it('shows what to do once every topic is finished', () => {
    renderPage();
    for (let i = 0; i < 10; i += 1) fireEvent.click(finishButton());
    expect(screen.getByRole('heading', { name: 'All ten topics done' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "I've finished it" })).not.toBeInTheDocument();
  });

  it('follows changes and clearing from another tab', () => {
    renderPage();
    const state = { examId: null, weeklyHours: 10, completedTopicIds: ['economics'] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: 1 }));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
    });
    expect(screen.getByText('0 of 10 topics done')).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(screen.getByText('1 of 10 topics done')).toBeInTheDocument();

    localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expect(screen.getByText('0 of 10 topics done')).toBeInTheDocument();
  });

  it('moves to the next exam once the saved one has started', () => {
    useStudyGuideStore.getState().selectExam('2027-02');
    vi.setSystemTime(new Date(2027, 1, 22, 9));
    renderPage();
    expect(screen.queryByRole('radio', { name: 'Feb 2027' })).not.toBeInTheDocument();
    expect(screen.getByText(/Feb 2027 exam has started/)).toBeInTheDocument();
  });

  it('still helps when no exam dates are left', () => {
    vi.setSystemTime(new Date(2028, 0, 1));
    renderPage();
    expect(screen.getByText(/Dates for the next exams/)).toBeInTheDocument();
    expect(screen.queryByText('Your weeks, in three phases')).not.toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toHaveLength(10);
  });

  it('warns when the browser refuses to save', () => {
    renderPage();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    fireEvent.click(finishButton());
    expect(screen.getByRole('alert')).toHaveTextContent(/isn't letting this site save/);
    expect(screen.getByText('1 of 10 topics done')).toBeInTheDocument();
    setItem.mockRestore();
    act(() => useStudyGuideStore.getState().setWeeklyHours(15));
  });
});
