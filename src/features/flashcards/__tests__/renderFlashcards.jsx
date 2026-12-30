/* eslint-disable react-refresh/only-export-components -- test helpers are never hot reloaded */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { ROUTES } from '@/config/routes';

import FlashcardsPage from '../pages/FlashcardsPage';
import StudySetPage from '../pages/StudySetPage';

/** Longer than the guard against double taps. */
const SETTLED_MS = 300;

export const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, SETTLED_MS)));

function Address() {
  const { pathname, search } = useLocation();
  return <output aria-label="Address">{pathname + search}</output>;
}

/** An API that answers from `cardsByModule`. Set `api.isDown` or `api.failing` to break it. */
export function createFakeApi(cardsByModule) {
  const api = { isDown: false, failing: new Set() };
  api.fetch = async (path) => {
    if (api.isDown) throw new Error('offline');
    const { pathname, searchParams } = new URL(path, 'http://test');
    const modules = Object.entries(cardsByModule).map(([moduleRef, cards]) => {
      const [topicId, moduleId] = moduleRef.split('.');
      return { moduleRef, topicId, moduleId, cards };
    });
    if (pathname.endsWith('/modules')) {
      return {
        data: modules.map(({ topicId, moduleId, cards }) => ({
          topicId,
          moduleId,
          topicTitle: `Topic ${topicId}`,
          moduleTitle: `Module ${moduleId}`,
          cardCount: cards.length,
        })),
      };
    }
    const wanted = searchParams.get('modules').split(',');
    return {
      data: modules.filter(
        ({ moduleRef }) => wanted.includes(moduleRef) && !api.failing.has(moduleRef)
      ),
    };
  };
  return api;
}

export function renderFlashcards(path, extraRoutes = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Address />
        <Routes>
          <Route path={ROUTES.FLASHCARDS} element={<FlashcardsPage />} />
          <Route path={ROUTES.FLASHCARDS_STUDY} element={<StudySetPage />} />
          {extraRoutes}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
