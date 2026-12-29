import { CFA_L1_TOPIC_KEYS } from '@/features/cfa/constants/level1TopicKeys';
import { toCalendarDay } from '@/utils/calendarDay';

/**
 * CFA Level I exam windows. `startDay` is the first day of the window.
 * Add new windows at the end as CFA Institute announces them. Past ones hide themselves.
 */
export const LEVEL_1_EXAMS = [
  { id: '2027-02', label: 'Feb 2027', startDay: toCalendarDay(2027, 2, 22) },
  { id: '2027-05', label: 'May 2027', startDay: toCalendarDay(2027, 5, 11) },
  { id: '2027-08', label: 'Aug 2027', startDay: toCalendarDay(2027, 8, 15) },
  { id: '2027-11', label: 'Nov 2027', startDay: toCalendarDay(2027, 11, 13) },
];

/**
 * Topics in recommended study order. Weights are CFA Institute's for exams from February 2027.
 * Hours share 210 learning hours in proportion to the middle of each weight range.
 * `id` is the topic's slug in the curriculum API.
 */
export const STUDY_TOPICS = [
  {
    id: CFA_L1_TOPIC_KEYS.QUANTITATIVE_METHODS,
    title: 'Quantitative Methods',
    weight: '11–14%',
    hours: 26,
    reason: 'The maths every later topic borrows.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.FINANCIAL_STATEMENT_ANALYSIS,
    title: 'Financial Statement Analysis',
    weight: '11–14%',
    hours: 26,
    reason: 'Long and detailed, so meet it while you are fresh.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.CORPORATE_ISSUERS,
    title: 'Corporate Finance',
    weight: '6–9%',
    hours: 15,
    reason: 'Short, and it uses the statements you just learned.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.EQUITY_INVESTMENTS,
    title: 'Equities',
    weight: '11–14%',
    hours: 26,
    reason: 'Puts statements and discounting to work on valuation.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.FIXED_INCOME,
    title: 'Fixed Income',
    weight: '11–14%',
    hours: 26,
    reason: 'The hardest maths for many. Give it a clear run.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.DERIVATIVES,
    title: 'Derivatives and Risk Management',
    weight: '6–9%',
    hours: 15,
    reason: 'Easier right after bonds.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.ALTERNATIVE_INVESTMENTS,
    title: 'Alternative Investments',
    weight: '6–9%',
    hours: 15,
    reason: 'Mostly concepts, so a lighter stretch.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.ECONOMICS,
    title: 'Economics',
    weight: '6–9%',
    hours: 15,
    reason: 'Stands alone, so it fits here without slowing you down.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.PORTFOLIO_MANAGEMENT,
    title: 'Portfolio Construction',
    weight: '8–12%',
    hours: 20,
    reason: 'Pulls the asset classes together.',
  },
  {
    id: CFA_L1_TOPIC_KEYS.ETHICS,
    title: 'Ethical and Professional Standards',
    weight: '10–15%',
    hours: 26,
    reason: 'Judgement and wording. Best kept close to exam day.',
  },
];

/** Hours for mixed questions, mocks and final review, on top of the topic hours. */
export const PRACTICE_HOURS = 90;

/** The last stretch before the exam, kept for review only. */
export const FINAL_REVIEW_DAYS = 7;

/** A new student starts on the first exam that leaves at least this long to prepare. */
export const COMFORTABLE_PREP_DAYS = 120;

export const WEEKLY_HOURS = { min: 5, max: 40, step: 5, default: 15 };

/** How a week's hours are shared out. `share` is a percentage and adds up to 100. */
export const WEEKLY_RHYTHM = [
  { day: 'Mon', share: 15, kind: 'learn', activity: 'New module' },
  { day: 'Tue', share: 15, kind: 'practise', activity: "Questions on Monday's module" },
  { day: 'Wed', share: 15, kind: 'learn', activity: 'New module' },
  { day: 'Thu', share: 15, kind: 'practise', activity: "Questions on Wednesday's module" },
  { day: 'Fri', share: 0, kind: 'rest', activity: 'Free, or catch up' },
  {
    day: 'Sat',
    share: 30,
    kind: 'learn',
    activity: 'Long session: finish the module, then questions',
  },
  { day: 'Sun', share: 10, kind: 'review', activity: 'Revisit old mistakes' },
];
