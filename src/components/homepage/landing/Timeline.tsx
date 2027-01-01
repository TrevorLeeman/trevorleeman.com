import type { RefObject } from 'react';
import { chapters } from './story';

type TimelineProps = {
  active: number;
  /** The bar that fills with the scroll. useStory moves it directly, without a render. */
  progressRef: RefObject<HTMLSpanElement>;
};

/**
 * The foot of the story: a scroll cue on the landing, then the years, each a
 * link to its chapter, with a way out for anyone who would rather skip ahead.
 */
const Timeline = ({ active, progressRef }: TimelineProps) => {
  const started = active > 0;
  const fade = 'col-start-1 row-start-1 transition-[opacity,visibility] duration-500 motion-reduce:transition-none';

  return (
    <div className="container-page grid shrink-0 items-end pb-3 pt-5 sm:pb-5 squat:!pb-0 squat:!pt-2">
      <a
        href={`#${chapters[0].id}`}
        className={`${fade} flex min-h-[44px] w-fit flex-col items-center gap-1.5 justify-self-center font-mono text-[0.65rem] squat:!min-h-0 uppercase tracking-label text-muted hover:text-ink ${
          started ? 'invisible opacity-0' : 'pointer-events-auto visible opacity-100'
        }`}
      >
        Scroll for the story
        <span aria-hidden="true" className="h-7 w-px squat:hidden bg-gradient-to-b from-signal to-transparent" />
      </a>

      <nav
        aria-label="Career timeline"
        className={`${fade} ${started ? 'pointer-events-auto visible opacity-100' : 'invisible opacity-0'}`}
      >
        <div className="relative">
          <div className="absolute -top-12 right-0">
            <a
              href="#work"
              className={`min-h-[44px] items-center font-mono text-[0.65rem] uppercase tracking-label text-muted transition-colors hover:text-ink ${
                active === chapters.length ? 'invisible' : ''
              } flex`}
            >
              Skip to the work
            </a>
          </div>
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-line" />
          <span
            ref={progressRef}
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px origin-left will-change-transform bg-gradient-to-r from-accent to-signal"
            style={{ transform: 'scaleX(0)' }}
          />
          <ol className="flex list-none justify-between">
            {chapters.map((chapter, index) => {
              const current = active === index + 1;
              return (
                <li key={chapter.id}>
                  <a
                    href={`#${chapter.id}`}
                    aria-current={current ? 'step' : undefined}
                    aria-label={`${chapter.year}: ${chapter.title}`}
                    className={`relative flex min-h-[44px] min-w-[44px] items-center font-mono text-xs transition-colors duration-300 hover:text-ink ${
                      index === 0 ? 'justify-start' : index === chapters.length - 1 ? 'justify-end' : 'justify-center'
                    } ${current ? 'text-ink' : 'text-muted'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -top-[3px] h-[7px] w-[7px] rounded-full transition-colors duration-300 ${
                        active > index ? 'bg-signal' : 'bg-line-strong'
                      }`}
                    />
                    {chapter.year}
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      </nav>
    </div>
  );
};

export default Timeline;
