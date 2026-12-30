import PropTypes from 'prop-types';
import React, { memo } from 'react';

import { Button } from '@/components/ui';
import { cfaTopicPath } from '@/config/routes';
import { formatCalendarDay } from '@/utils/calendarDay';

import { topicShape } from '../propTypes';

import { ActionLink } from './ActionLink';

export const NextTopic = memo(function NextTopic({ topic = null, onTopicDoneChange }) {
  if (!topic) {
    return (
      <div className="bg-surface p-7">
        <h2 className="text-2xl font-bold tracking-tight">All ten topics done</h2>
        <p className="mt-1.5 text-base text-ink-secondary">
          Move to timed questions and full mocks. Let your mock results choose what you reopen.
        </p>
      </div>
    );
  }

  const handleFinished = (event) => {
    // The button moves on to the next topic straight away, so the second click of a
    // double-click would tick a topic that the student has not studied.
    if (event.detail > 1) return;
    onTopicDoneChange(topic.id, true);
  };

  return (
    <div className="bg-surface p-7">
      <p className="text-sm font-semibold text-ink-secondary">Study next</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight">{topic.title}</h2>
      <p className="mb-5 mt-1.5 text-base text-ink-secondary">
        {topic.reason} Plan {topic.hours} hours
        {topic.finishBy !== null && ` and finish by ${formatCalendarDay(topic.finishBy)}`}.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <ActionLink to={cfaTopicPath(topic.id)}>Open this topic</ActionLink>
        <Button
          variant="secondary"
          size="lg"
          onClick={handleFinished}
          className="rounded-lg! border-brand px-5 text-brand"
        >
          I&apos;ve finished it
        </Button>
      </div>
    </div>
  );
});

NextTopic.propTypes = {
  topic: topicShape,
  onTopicDoneChange: PropTypes.func.isRequired,
};

NextTopic.displayName = 'NextTopic';
