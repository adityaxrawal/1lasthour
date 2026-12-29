import { ChevronDown } from 'lucide-react';
import PropTypes from 'prop-types';
import React, { memo, useId, useState } from 'react';

import { cn } from '@/utils/cn';

/**
 * A list of questions where one answer is open at a time.
 * Closed answers use `hidden`, so keyboards and screen readers skip them.
 */
const Accordion = memo(function Accordion({ items, defaultOpenId = null }) {
  const [openId, setOpenId] = useState(defaultOpenId);
  const baseId = useId();

  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map(({ id, title, content }) => {
        const isOpen = id === openId;
        const buttonId = `${baseId}-${id}-button`;
        const panelId = `${baseId}-${id}-panel`;

        return (
          <div key={id}>
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : id)}
                className="flex min-h-16 w-full items-center justify-between gap-4 py-3 text-left text-lg text-ink hover:text-highlight"
              >
                {title}
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>
            </h3>
            <section id={panelId} aria-labelledby={buttonId} hidden={!isOpen} className="pb-6">
              {content}
            </section>
          </div>
        );
      })}
    </div>
  );
});

Accordion.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      content: PropTypes.node.isRequired,
    })
  ).isRequired,
  defaultOpenId: PropTypes.string,
};

Accordion.displayName = 'Accordion';

export { Accordion };
