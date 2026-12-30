import { ChartLineUp, Cursor, Eye, FlowArrow, PencilLine, UsersThree } from 'phosphor-react';
import Section from '../ui/Section';
import Eyebrow from '../ui/Eyebrow';
import Reveal from '../ui/Reveal';

const pillars = [
  {
    icon: Eye,
    title: 'Start with the reader',
    description:
      'I dug into our data to learn what brings physicians back, and the team now works from those numbers. Medical Matchup gives them a reason to return every day, and its group of loyal players has tripled.',
  },
  {
    icon: PencilLine,
    title: 'Design is part of the job',
    description:
      'I think through the screens, the empty states, and the words on the buttons as I build. When our designer was away for a major launch, I pulled the final artwork together myself and we shipped on the deadline.',
  },
  {
    icon: Cursor,
    title: 'Sweat the experience',
    description:
      'Nobody should have to fight the page. I took the full reload out of login and signup, stopped banners and ads from piling up on each other, and gave stuck puzzle players hints so they can keep going.',
  },
  {
    icon: ChartLineUp,
    title: 'Decide with evidence',
    description:
      'I look at what readers do before and after a change, and I put the trade-offs in writing. That includes my own work: I recommended against a framework migration I was leading, and the time went into features.',
  },
  {
    icon: FlowArrow,
    title: 'Turn fixes into products',
    description:
      'I like building things that keep working after I move on. The QA suite does the job of an outside testing contract, product launches its own A/B tests, and editors run the puzzle calendar.',
  },
  {
    icon: UsersThree,
    title: 'Make the team better',
    description:
      'I work closely with product, editorial, marketing, data, ad ops, and outside vendors, and I keep the whole picture in view. I leave behind faster deploys, one-command setup, and docs the next person can use.',
  },
];

const Approach = () => (
  <Section id="approach" labelledBy="approach-title">
    <Reveal className="max-w-2xl">
      <Eyebrow>04 · How I work</Eyebrow>
      <h2
        id="approach-title"
        className="mt-5 font-display text-3xl font-bold tracking-tight text-ink [text-wrap:balance] sm:text-4xl"
      >
        Good products come from caring how they feel to use.
      </h2>
    </Reveal>

    <div className="mt-10 grid gap-8 md:mt-12 md:grid-cols-3 md:gap-8">
      {pillars.map((pillar, index) => (
        <Reveal key={pillar.title} delay={index * 0.08} className="h-full">
          {/* Stacked on mobile, the first pillar's rule floats alone under the
              heading, so it only joins the shared md line. */}
          <div className={`h-full border-line ${index === 0 ? 'md:border-t md:pt-6' : 'border-t pt-6'}`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold text-ink">
                <pillar.icon size={20} weight="bold" aria-hidden="true" className="shrink-0 text-accent" />
                {pillar.title}
              </h3>
              <span className="font-mono text-xs tracking-label text-muted">0{index + 1}</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed [text-wrap:balance]">{pillar.description}</p>
          </div>
        </Reveal>
      ))}
    </div>
  </Section>
);

export default Approach;
