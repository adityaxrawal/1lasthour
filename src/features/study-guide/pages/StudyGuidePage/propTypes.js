import PropTypes from 'prop-types';

export const examShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  startDay: PropTypes.number.isRequired,
});

export const topicShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  weight: PropTypes.string.isRequired,
  hours: PropTypes.number.isRequired,
  reason: PropTypes.string.isRequired,
  isDone: PropTypes.bool.isRequired,
  finishBy: PropTypes.number,
});

const dayRangeShape = PropTypes.shape({
  start: PropTypes.number.isRequired,
  end: PropTypes.number.isRequired,
});

export const phasesShape = PropTypes.shape({
  learn: dayRangeShape,
  practise: dayRangeShape,
  final: dayRangeShape,
});

export const planShape = PropTypes.shape({
  daysLeft: PropTypes.number,
  status: PropTypes.shape({ level: PropTypes.string.isRequired }),
  phases: phasesShape.isRequired,
  topics: PropTypes.arrayOf(topicShape).isRequired,
  nextTopic: topicShape,
  doneCount: PropTypes.number.isRequired,
});
