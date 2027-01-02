import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUpRight } from 'phosphor-react';
import Eyebrow from '../ui/Eyebrow';
import ButtonLink from '../ui/ButtonLink';
import Socials from './Socials';
import Stage from './landing/Stage';
import Timeline from './landing/Timeline';
import { chapters } from './landing/story';
import { useStory } from './landing/useStory';
import { LINKEDIN_URL } from '../../lib/links';

/** Scroll distance from one chapter to the next, in svh. The first is longer, so the crew has time to enjoy its work. */
const STEP = 110;
const FIRST_STEP = 180;

/** How far down the track each chapter settles, in svh. */
const STOPS = chapters.map((_, i) => FIRST_STEP + i * STEP);

/** The short version, for anyone who never scrolls. */
const proof = [
  { value: '47 → 7 min', spoken: '47 minutes to 7', label: 'deploys' },
  { value: '~90%', spoken: 'Roughly 90%', label: 'fewer open security findings' },
  { value: 'High six figures', label: 'in deals unlocked' },
];

/**
 * One panel of copy. On stage, every panel shares the same spot and only the
 * current one is up, so words fade in place instead of riding past. The old copy
 * clears quickly and the new copy is readable almost at once, then settles, so a
 * brisk scroll never outruns it. `near` keeps the panels that could be next on
 * their own layers, ready to fade without a repaint. `flat` is the layout
 * without a scene, where the panels simply stack.
 */
type CopyProps = { up: boolean; near: boolean; flat: boolean; id?: string; children: ReactNode };

const Copy = ({ up, near, flat, id, children }: CopyProps) => (
  <div
    id={id}
    className={
      flat
        ? 'container-page py-12'
        : `container-page col-start-1 row-start-1 flex flex-col justify-end transition-[opacity,transform] ease-signal motion-reduce:transition-none wide:justify-center ${
            near ? 'will-change-[opacity,transform]' : ''
          } ${
            up
              ? 'translate-y-0 opacity-100 delay-75 duration-500'
              : 'translate-y-2 opacity-0 duration-150 motion-reduce:translate-y-0'
          }`
    }
  >
    <div className={`w-fit max-w-full ${up || flat ? 'pointer-events-auto' : ''}`}>{children}</div>
  </div>
);

/**
 * The landing. A 3D scene stays in place while the visitor scrolls through ten
 * years of work, and one set of blocks is rebuilt into something from each
 * chapter. The scroll drives the rebuilding directly, and when it stops, so
 * does everything on screen but the crew on the landing, who fidget.
 */
const Hero = () => {
  const [flat, setFlat] = useState(false);
  const goFlat = useCallback(() => setFlat(true), []);
  const { sectionRef, progressRef, position, active, shown } = useStory(flat);

  return (
    <section id="top" ref={sectionRef} aria-labelledby="hero-title" className="relative">
      {/* The canvas is sized to the largest viewport, so a phone's collapsing address bar never resizes it. */}
      <div className={flat ? '' : 'sticky top-16 h-[calc(100lvh-4rem)] overflow-hidden'}>
        {!flat && (
          <>
            <Stage position={position} onUnavailable={goFlat} />
            <div aria-hidden="true" className="story-scrim pointer-events-none absolute inset-0" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-canvas via-canvas/80 to-transparent"
            />
          </>
        )}

        <div className={flat ? '' : 'pointer-events-none relative flex h-[calc(100svh-4rem)] flex-col'}>
          <div className={flat ? '' : 'grid min-h-0 flex-1 pt-6 squat:pt-3'}>
            <Copy up={shown === 0} near={active <= 1} flat={flat}>
              <div className="rise-eyebrow">
                <Eyebrow>
                  <span className="hidden xs:inline">Seattle, WA · </span>Senior Software Engineer
                  <span className="hidden sm:inline">, Team Lead</span>
                </Eyebrow>
              </div>

              <h1 id="hero-title" className="rise-name mt-3 font-display font-bold text-ink sm:mt-5 squat:!mt-1">
                <span className="block text-xl font-medium leading-snug sm:text-2xl 2xl:text-3xl squat:!text-base">
                  Trevor Leeman<span className="sr-only">: </span>
                </span>
                <span className="mt-1 block text-[clamp(2rem,9.4vw,4rem)] leading-[0.95] tracking-tighter sm:mt-2 wide:text-[clamp(2.75rem,min(6.2vw,26svh_-_132px),7.5rem)] [@media(min-width:640px)_and_(min-aspect-ratio:1/1)_and_(max-height:719px)]:!text-[clamp(2.25rem,min(6.2vw,26svh_-_110px),7.5rem)]">
                  Full-stack <br className="hidden wide:inline squat:hidden" />
                  engineer. <br />
                  Agents <br className="hidden wide:inline squat:hidden" />
                  included.
                </span>
              </h1>

              <p className="rise-line mt-4 max-w-[44ch] text-base leading-relaxed [text-wrap:balance] sm:mt-6 sm:text-lg 2xl:text-xl squat:!mt-2 squat:!text-sm">
                I build products end to end and direct AI agents that prove their work.{' '}
                <span className="hidden sm:inline">
                  My latest is a daily puzzle game for physicians, live within a month.
                </span>
              </p>

              <dl className="rise-body mt-4 flex flex-wrap items-start gap-x-3 gap-y-2 xs:gap-x-6 sm:mt-6 [@media(min-width:640px)_and_(min-aspect-ratio:1/1)_and_(max-height:719px)]:hidden [@media(max-width:639px)_and_(max-height:700px)]:hidden">
                {proof.map(({ value, spoken, label }) => (
                  <div key={label} className="flex flex-col-reverse justify-end">
                    <dt className="max-w-[7.5em] text-[0.7rem] leading-snug sm:max-w-[9.5em] sm:text-xs text-muted">
                      {label}
                    </dt>
                    <dd className="whitespace-nowrap font-mono text-[0.8rem] text-ink sm:text-base">
                      <span aria-hidden={spoken ? true : undefined}>{value}</span>
                      {spoken && <span className="sr-only">{spoken}</span>}
                    </dd>
                  </div>
                ))}
              </dl>

              <div
                className={`rise-frame mt-5 flex flex-wrap items-center gap-3 sm:mt-7 squat:!mt-3 ${
                  shown === 0 || flat ? '' : 'invisible'
                }`}
              >
                <ButtonLink href="/#work">
                  See the work
                  <ArrowDown size={14} weight="bold" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink href={LINKEDIN_URL} variant="secondary" className="hidden sm:inline-flex">
                  Connect on LinkedIn
                  <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                </ButtonLink>
                <div className="ml-1">
                  <Socials />
                </div>
              </div>
            </Copy>

            {chapters.map((chapter, index) => (
              <Copy
                key={chapter.id}
                id={flat ? chapter.id : undefined}
                up={shown === index + 1}
                near={Math.abs(active - index - 1) <= 1}
                flat={flat}
              >
                <div className="max-w-[34rem] pb-9 wide:pb-0 2xl:max-w-[40rem]">
                  <Eyebrow>
                    {chapter.year} · {chapter.place}
                  </Eyebrow>
                  <h2 className="mt-3 font-display text-3xl font-bold leading-[1.05] tracking-tight text-ink [text-wrap:balance] wide:max-w-[9.25em] sm:mt-5 sm:text-5xl xl:text-6xl 2xl:text-7xl squat:!mt-1 squat:!text-2xl">
                    {chapter.title}
                  </h2>
                  <p className="mt-3 max-w-[46ch] text-base leading-relaxed [text-wrap:balance] wide:max-w-[38ch] sm:mt-5 sm:text-lg 2xl:text-xl squat:!mt-2 squat:!text-sm">
                    {chapter.body}
                  </p>
                  <p className="mt-3 font-mono text-[0.7rem] uppercase leading-relaxed tracking-label text-muted sm:mt-5 squat:hidden [@media(max-width:639px)_and_(max-height:700px)]:hidden">
                    {chapter.skills.join(' · ')}
                  </p>
                  {index === chapters.length - 1 && (
                    <div className={`mt-5 sm:mt-7 squat:!mt-2 ${shown === index + 1 || flat ? '' : 'invisible'}`}>
                      <ButtonLink href="/#work">
                        See the work
                        <ArrowDown size={14} weight="bold" aria-hidden="true" />
                      </ButtonLink>
                    </div>
                  )}
                </div>
              </Copy>
            ))}
          </div>

          {!flat && <Timeline active={active} progressRef={progressRef} />}
        </div>
      </div>

      {/* The scroll track: empty distance, with an anchor where each chapter settles. */}
      {!flat && (
        <>
          <div aria-hidden="true" style={{ height: `${STOPS[STOPS.length - 1]}svh` }} />
          {chapters.map((chapter, index) => (
            <div
              key={chapter.id}
              id={chapter.id}
              data-stop
              aria-hidden="true"
              className="pointer-events-none absolute left-0 h-px w-px"
              style={{ top: `${STOPS[index]}svh` }}
            />
          ))}
        </>
      )}
    </section>
  );
};

export default Hero;
