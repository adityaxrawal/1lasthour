import PropTypes from 'prop-types';

/** What `useStudySession` returns once a set is open and its cards are loaded. */
export const sessionShape = PropTypes.shape({
  studySet: PropTypes.shape({
    id: PropTypes.string.isRequired,
    turn: PropTypes.number.isRequired,
    answers: PropTypes.array.isRequired,
  }).isRequired,
  cardsById: PropTypes.instanceOf(Map).isRequired,
  progress: PropTypes.shape({
    cardIds: PropTypes.arrayOf(PropTypes.string).isRequired,
    currentId: PropTypes.string,
    remainingCount: PropTypes.number.isRequired,
    doneCount: PropTypes.number.isRequired,
    total: PropTypes.number.isRequired,
    missesById: PropTypes.objectOf(PropTypes.number).isRequired,
  }).isRequired,
});
