import Section from '../ui/Section';
import Eyebrow from '../ui/Eyebrow';
import Reveal from '../ui/Reveal';

const details = [
  { label: 'Location', value: 'Seattle, WA' },
  { label: 'Background', value: 'IT, then full-stack software' },
  { label: 'Off hours', value: 'Homelab, self-hosting, optimizing' },
];

/** Short, direct answers to what people (and the assistants they ask) want to know. */
const answers = [
  {
    question: 'What does Trevor Leeman do?',
    answer:
      'I’m a Senior Software Engineer and Team Lead at M3 USA, based in Seattle. I lead the engineers who build MDLinx, a news site for physicians, and I still build alongside them.',
  },
  {
    question: 'What has Trevor built?',
    answer:
      'Medical Matchup, a daily medical puzzle game, and an interactive chat product that unlocked high six figures in deals. I also built the automated QA suite and A/B testing setup for MDLinx.',
  },
  {
    question: 'How does Trevor work with AI agents?',
    answer:
      'I give agents a clear goal, build in guardrails, and ask for proof. One example is Medical Matchup, where an AI agent drafts each puzzle and an editor approves it.',
  },
  {
    question: 'What technologies does Trevor use?',
    answer:
      'Mostly TypeScript, React, Next.js, Node.js, and GraphQL, along with Python, Django, PostgreSQL, AWS, and Google Cloud. I self-host with Docker, Coolify, Traefik, and Cloudflare, and use Claude Code every day.',
  },
];

const About = () => (
  <Section id="about" label="About">
    <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
      <Reveal>
        <Eyebrow>05 · About</Eyebrow>
        <h2
          id="about-title"
          className="mt-5 max-w-2xl font-display text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl"
        >
          I’m a software engineer in Seattle with an IT background and an optimizer’s brain.
        </h2>
        <p className="mt-6 max-w-2xl text-base leading-relaxed sm:text-lg">
          I run a homelab, self-host what I can, and believe the best products come from engineers who sweat both the
          database and the drop shadow. These days that means leading a team at M3 USA and building the products
          physicians use on MDLinx.
        </p>
      </Reveal>

      <Reveal delay={0.08}>
        <dl className="divide-y divide-line border-y border-line">
          {details.map(detail => (
            <div key={detail.label} className="grid grid-cols-[7rem_1fr] items-baseline gap-4 py-4">
              <dt className="font-mono text-[0.7rem] uppercase tracking-label text-muted">{detail.label}</dt>
              <dd className="font-mono text-sm text-ink">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </Reveal>
    </div>

    <Reveal className="mt-16">
      <h3 className="font-mono text-xs uppercase tracking-label text-muted">Quick answers</h3>
      <div className="mt-6 grid gap-x-16 gap-y-8 md:grid-cols-2">
        {answers.map(item => (
          <div key={item.question}>
            <h4 className="font-display text-lg font-semibold leading-snug text-ink">{item.question}</h4>
            <p className="mt-2.5 max-w-[60ch] text-sm leading-relaxed [text-wrap:balance]">{item.answer}</p>
          </div>
        ))}
      </div>
    </Reveal>
  </Section>
);

export default About;
