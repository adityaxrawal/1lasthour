/** Words for each phase. Dates come from the plan, matched by `id`. */
export const PHASE_CONTENT = [
  {
    id: 'learn',
    title: 'Learn',
    colorClass: 'bg-brand',
    advice: 'Take one topic at a time. Read a module, then answer questions on it the same week.',
    cueLabel: 'Move on when',
    cue: 'all ten topics are ticked. Finished beats perfect.',
  },
  {
    id: 'practise',
    title: 'Practise',
    colorClass: 'bg-secondary',
    advice:
      'Mix all topics together and sit full mocks, 4 to 6 if you can. Spend as long reviewing a mock as sitting it.',
    cueLabel: 'Move on when',
    cue: 'you can finish 90 questions in 135 minutes without rushing the end.',
  },
  {
    id: 'final',
    title: 'Final week',
    colorClass: 'bg-highlight',
    advice:
      'Nothing new. Reread Ethics, write formulas from memory and go back through your mistakes.',
    cueLabel: 'Stop when',
    cue: "it's the evening before. Sleep is worth more than one last module.",
  },
];

export const STUDY_PROBLEMS = [
  {
    id: 'forgetting',
    question: 'I forget what I studied a month ago',
    steps: [
      'Before each session, answer 10 questions on an older topic. No notes.',
      'Keep a one-line list of everything you get wrong.',
      'Go back to that list every Sunday, not to the whole chapter.',
    ],
  },
  {
    id: 'behind',
    question: "I've fallen behind",
    steps: [
      'Change your weekly hours at the top to what you really managed last week.',
      'Finish the four topics worth 11–14% each, and Ethics. Together they are at least half the exam.',
      'Read the key concepts of the lighter topics rather than skipping them. Anything can be tested.',
    ],
  },
  {
    id: 'wrong-answers',
    question: 'I understand it, but I get the questions wrong',
    steps: [
      'Stop reading. For the next week, spend half your time on questions.',
      "For each miss, write down why: didn't know it, misread it, or slipped in the maths.",
      'Fix the most common reason first. It is often misreading.',
    ],
  },
  {
    id: 'formulas',
    question: 'There are too many formulas',
    steps: [
      'Learn what each formula answers before you learn its symbols.',
      'Write five from memory each morning, then check them.',
      'Do the calculator steps by hand until your fingers know them.',
    ],
  },
  {
    id: 'ethics',
    question: 'Ethics feels like guesswork',
    steps: [
      'Learn the seven Standards by name first.',
      'Practise with cases. For each, say which Standard applies and what the person should have done.',
      'Read it again in the final week, when the wording will stick.',
    ],
  },
  {
    id: 'time',
    question: 'I run out of time',
    steps: [
      'Aim for 90 seconds a question. Check the clock every 30 questions, which should take 45 minutes.',
      'If a question stalls you, choose an answer, flag it and move on.',
      'Never leave a blank. Wrong answers cost nothing.',
    ],
  },
];

export const LAST_HOUR_STEPS = [
  {
    title: 'Formulas',
    minutes: 25,
    advice: 'Read your formula sheet once. Write out only the ones that still slip away.',
  },
  { title: 'Traps', minutes: 15, advice: 'Skim your mistake list from the mocks.' },
  { title: 'Ethics', minutes: 10, advice: 'Name the seven Standards.' },
  { title: 'Settle', minutes: 10, advice: 'Passport, calculator, water. Then stop.' },
];
