import PropTypes from 'prop-types';

import { CARD_KIND, GRADE } from '../constants/flashcardConstants';

export const choiceShape = PropTypes.shape({
  text: PropTypes.string.isRequired,
  isCorrect: PropTypes.bool.isRequired,
  note: PropTypes.string,
});

export const cardShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  topicId: PropTypes.string.isRequired,
  moduleId: PropTypes.string.isRequired,
  losId: PropTypes.string.isRequired,
  kind: PropTypes.oneOf(Object.values(CARD_KIND)).isRequired,
  question: PropTypes.string.isRequired,
  answer: PropTypes.string.isRequired,
  reason: PropTypes.string.isRequired,
  hint: PropTypes.string,
  latex: PropTypes.string,
  choices: PropTypes.arrayOf(choiceShape),
});

export const gradeOptionShape = PropTypes.shape({
  grade: PropTypes.oneOf(Object.values(GRADE)).isRequired,
  label: PropTypes.string.isRequired,
  when: PropTypes.string.isRequired,
});

export const moduleShape = PropTypes.shape({
  moduleRef: PropTypes.string.isRequired,
  topicId: PropTypes.string.isRequired,
  topicTitle: PropTypes.string.isRequired,
  moduleId: PropTypes.string.isRequired,
  moduleTitle: PropTypes.string.isRequired,
  cardCount: PropTypes.number.isRequired,
});
