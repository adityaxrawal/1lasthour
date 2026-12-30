import PropTypes from 'prop-types';
import React, { memo } from 'react';
import { Link } from 'react-router-dom';

import { cfaTopicPath } from '@/config/routes';
import { formatCalendarDay } from '@/utils/calendarDay';
import { cn } from '@/utils/cn';

import { topicShape } from '../propTypes';

function getFinishText({ isDone, finishBy }) {
  if (isDone) return 'Done';
  return finishBy === null ? '–' : formatCalendarDay(finishBy);
}

const TopicFact = memo(function TopicFact({ label, children }) {
  return (
    <div className="flex gap-1.5 md:block">
      <dt className="text-ink-secondary md:text-sm">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
});

TopicFact.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

TopicFact.displayName = 'TopicFact';

export const TopicRow = memo(function TopicRow({ topic, isNext, onDoneChange }) {
  return (
    <li
      className={cn(
        'grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3.5 md:grid-cols-[2.75rem_minmax(0,1fr)_18rem] md:px-5',
        topic.isDone && 'bg-surface'
      )}
    >
      <label className="grid h-11 w-11 cursor-pointer place-items-center">
        <input
          type="checkbox"
          checked={topic.isDone}
          onChange={(event) => onDoneChange(topic.id, event.target.checked)}
          aria-label={`${topic.title} finished`}
          className="h-6 w-6 cursor-pointer accent-success-mid dark:scheme-dark"
        />
      </label>

      <div>
        <p className="text-lg font-semibold">
          <Link
            to={cfaTopicPath(topic.id)}
            className={cn(
              'text-ink hover:text-brand hover:underline',
              topic.isDone && 'line-through'
            )}
          >
            {topic.title}
          </Link>
          {isNext && (
            <span className="ml-2.5 inline-block rounded-full border border-highlight px-2.5 text-sm font-bold">
              Next
            </span>
          )}
        </p>
        <p className="text-base text-ink-secondary">{topic.reason}</p>
      </div>

      <dl className="col-start-2 flex flex-wrap gap-x-4 text-base md:col-start-3 md:grid md:grid-cols-3">
        <TopicFact label="Weight">{topic.weight}</TopicFact>
        <TopicFact label="Plan">{topic.hours} h</TopicFact>
        <TopicFact label="Finish by">{getFinishText(topic)}</TopicFact>
      </dl>
    </li>
  );
});

TopicRow.propTypes = {
  topic: topicShape.isRequired,
  isNext: PropTypes.bool.isRequired,
  onDoneChange: PropTypes.func.isRequired,
};

TopicRow.displayName = 'TopicRow';
