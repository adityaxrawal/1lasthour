import {
  CARD_KIND,
  LAST_HOUR_SET_SIZE,
  MAX_SET_SIZE,
  NEW_CARDS_PER_DAY,
} from '../constants/flashcardConstants';

import { getRecallChance, isCardDue } from './schedule';

const isExamEssential = ({ kind }) => kind === CARD_KIND.TRAP || kind === CARD_KIND.FORMULA;

/** Takes one item from each module in turn, because mixed modules are remembered better. */
function interleaveModules(cards) {
  const byModule = new Map();
  for (const card of cards) {
    byModule.set(card.moduleRef, [...(byModule.get(card.moduleRef) ?? []), card]);
  }
  const groups = [...byModule.values()];
  const longest = Math.max(0, ...groups.map((group) => group.length));
  return Array.from({ length: longest }, (_, turn) =>
    groups.flatMap((group) => group[turn] ?? [])
  ).flat();
}

/** Splits cards into those to refresh, those never seen and those still fresh. */
export function groupCards(cards, memories, { today, examDay }) {
  const groups = { due: [], unseen: [], fresh: [] };
  for (const card of cards) {
    const memory = memories[card.id];
    if (!memory) groups.unseen.push(card);
    else if (isCardDue(memory, { version: card.version, today, examDay })) groups.due.push(card);
    else groups.fresh.push(card);
  }
  return groups;
}

/** Puts the cards closest to being forgotten first. */
function sortByRecall(cards, memories, today) {
  const chances = new Map(
    cards.map((card) => [card.id, getRecallChance(memories[card.id], today)])
  );
  return [...cards].sort((a, b) => chances.get(a.id) - chances.get(b.id));
}

const countNewToday = (memories, today) =>
  Object.values(memories).filter((memory) => memory.firstDay === today).length;

/**
 * Today's cards: everything due, then a few new ones, mixed across modules.
 */
export function selectTodayCards(cards, memories, context) {
  const { due, unseen } = groupCards(cards, memories, context);
  const newLimit = Math.max(0, NEW_CARDS_PER_DAY - countNewToday(memories, context.today));

  return [
    ...interleaveModules(sortByRecall(due, memories, context.today)),
    ...interleaveModules(unseen).slice(0, newLimit),
  ].slice(0, MAX_SET_SIZE);
}

/** One module's cards. When nothing is due or new, all of them, for practice. */
export function selectModuleCards(cards, memories, context) {
  const { due, unseen } = groupCards(cards, memories, context);
  const ready = [
    ...sortByRecall(due, memories, context.today),
    ...unseen.slice(0, NEW_CARDS_PER_DAY),
  ];
  return { cards: ready.length > 0 ? ready : cards, isPractice: ready.length === 0 };
}

/** The formulas and traps the student forgets most, for the hour before the exam. */
export function selectLastHourCards(cards, memories, { today }) {
  const studied = cards.filter((card) => isExamEssential(card) && memories[card.id]);
  return sortByRecall(studied, memories, today)
    .sort((a, b) => memories[b.id].lapses - memories[a.id].lapses)
    .slice(0, LAST_HOUR_SET_SIZE);
}

/** The soonest day after today with cards to study, or null when no module has been started. */
export function getNextStudyDay(cards, memories, { today }) {
  const tomorrow = today + 1;
  // A new card that did not fit into today is ready tomorrow.
  const days = cards.map((card) => Math.max(tomorrow, memories[card.id]?.dueDay ?? tomorrow));
  return days.length > 0 ? Math.min(...days) : null;
}
