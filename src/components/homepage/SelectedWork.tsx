import { Fingerprint, Flask, Lightning, ListChecks, Megaphone, PuzzlePiece, ShieldCheck } from 'phosphor-react';
import type { Icon } from 'phosphor-react';
import Section from '../ui/Section';
import Eyebrow from '../ui/Eyebrow';
import Reveal from '../ui/Reveal';
import { Tech } from '../ui/TechBadge';
import TechChips from '../ui/TechChips';

type Initiative = {
  period: string;
  title: string;
  icon: Icon;
  /** The outcome in one line, for anyone who only skims. */
  result: string;
  impact: string;
  stack?: string[];
};

const initiatives: Initiative[] = [
  {
    period: '2026',
    title: 'Medical Matchup',
    icon: PuzzlePiece,
    result: 'Loyal players tripled, and no other MDLinx feature has a higher share.',
    impact:
      'A daily medical puzzle game I built end to end and had in production within a month. Hundreds of people played it in the first week. I then built the AI pipeline that drafts each new puzzle for editors to review, so the game runs without an engineer, and two new ad units monetize it.',
    stack: ['Next.js', 'TypeScript', 'GraphQL', 'Contentful', 'Segment', 'Google Ad Manager'],
  },
  {
    period: '2026',
    title: 'Automated QA suite',
    icon: ListChecks,
    result: 'It took over the job of an outside testing contract.',
    impact:
      'This one started with me. I compared testing frameworks, brought the first automated browser tests to MDLinx, and covered the flows that can’t break, like registration and sign-in. It grew into an automated suite good enough to replace a paid service.',
    stack: ['Playwright'],
  },
  {
    period: '2026 · ongoing',
    title: 'Security remediation program',
    icon: ShieldCheck,
    result: 'Open security findings fell by roughly 90%.',
    impact:
      'I turned vulnerability cleanup into a routine: swept every repo against a large npm supply-chain attack list, drove scanner adoption, and moved every server, Lambda, and build to a supported Node version. A CLI I built keeps it going with one PR per fix, each with validation evidence, a smoke-test report, and a risk score.',
    stack: ['Node.js', 'npm', 'Docker', 'GitHub Actions', 'Aikido'],
  },
  {
    period: '2026',
    title: 'Consent management',
    icon: Fingerprint,
    result: 'I took the lead on how MDLinx handles reader privacy choices.',
    impact:
      'Consent is easy to get almost right. A reader makes one choice, and every page, analytics tool, and ad has to respect it. I took this on myself, built the consent banner, and gave the small details the attention they need.',
  },
  {
    period: '2025',
    title: 'Flashpoint',
    icon: Lightning,
    result: 'A new content product, taken from concept to production.',
    impact:
      'An overlay that brings quizzes, articles, Digital Rounds, and contributor bios together anywhere on MDLinx. I owned the whole build, including deep linking, video banners, preview mode, and the analytics layer, through two rounds of acceptance testing with editorial, marketing, data, and client services.',
    stack: ['Next.js', 'GraphQL', 'Contentful', 'Segment', 'Hotjar', 'Snowflake'],
  },
  {
    period: '2024 · 2025',
    title: 'SmartestDoc sponsored campaigns',
    icon: Megaphone,
    result: 'The first campaign met its contracted delivery targets.',
    impact:
      'I built the sponsored version of MDLinx’s medical quiz end to end: content models, campaign questions, scheduling, theming, stats pages, ad configuration, and an email integration that reaches into the data platform.',
    stack: ['Next.js', 'GraphQL', 'Contentful', 'Iterable', 'AWS Lambda', 'Google Ad Manager'],
  },
  {
    period: '2024 · ongoing',
    title: 'Experimentation platform',
    icon: Flask,
    result: 'From no A/B testing to a product team that launches its own tests.',
    impact:
      'I evaluated GrowthBook in a written trade-off analysis, built the integration, and worked with the data team to feed results from Snowflake. The first experiment found a survey design that readers engaged with more. Deploy hooks then let product launch tests without an engineer.',
    stack: ['GrowthBook', 'Next.js', 'Google Tag Manager', 'Segment', 'Snowflake'],
  },
];

const tech: Tech[] = [
  { label: 'TypeScript', icon: '/icons/typescript.svg' },
  { label: 'React', icon: '/icons/react.svg' },
  { label: 'Next.js', icon: '/icons/nextjs.svg', invertInDark: true },
  { label: 'Node.js', icon: '/icons/nodejs.svg' },
  { label: 'GraphQL', icon: '/icons/graphql.svg' },
  { label: 'Django', icon: '/icons/django.svg' },
  { label: 'PostgreSQL', icon: '/icons/postgres.svg' },
  { label: 'Contentful', icon: '/icons/contentful.svg' },
  { label: 'Tailwind CSS', icon: '/icons/tailwind.svg' },
  { label: 'Docker', icon: '/icons/docker.svg' },
  { label: 'Kubernetes', icon: '/icons/kubernetes.svg' },
  { label: 'Terraform', icon: '/icons/terraform.svg' },
  { label: 'GitHub Actions', icon: '/icons/github-actions.svg' },
  { label: 'GCP', icon: '/icons/google-cloud.svg' },
  { label: 'AWS', icon: '/icons/aws.svg' },
  { label: 'Google Ad Manager', icon: '/icons/google-ads.svg' },
  { label: 'Jest', icon: '/icons/jest.svg' },
  { label: 'Vitest', icon: '/icons/vitest.svg' },
];

const SelectedWork = () => (
  <Section id="work" labelledBy="work-title">
    <Reveal>
      <Eyebrow>01 · Selected work</Eyebrow>
      <h2 id="work-title" className="mt-5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        Recent work at MDLinx.
      </h2>
      <p className="mt-6 max-w-[68ch] text-base leading-relaxed [text-wrap:balance] sm:text-lg">
        MDLinx is M3 USA&rsquo;s news and content site for physicians. These projects made the biggest difference to its
        readers, its revenue, and how we ship.
      </p>
    </Reveal>

    <div className="mt-12 divide-y divide-line border-y border-line">
      {initiatives.map((initiative, index) => (
        <Reveal key={initiative.title} delay={index * 0.05}>
          <article className="grid gap-x-10 gap-y-2 py-8 md:grid-cols-[9.5rem_1fr]">
            <p className="font-mono text-xs uppercase tracking-label text-muted md:pt-1.5">{initiative.period}</p>
            <div>
              <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold text-ink">
                <initiative.icon size={20} weight="bold" aria-hidden="true" className="shrink-0 text-accent" />
                {initiative.title}
              </h3>
              <p className="mt-3 max-w-[60ch] text-base font-medium leading-snug text-ink [text-wrap:balance]">
                {initiative.result}
              </p>
              <p className="mt-2 max-w-[68ch] text-sm leading-relaxed">{initiative.impact}</p>
              {initiative.stack && (
                <p className="mt-5 font-mono text-[0.7rem] uppercase tracking-label text-muted">
                  {initiative.stack.join(' · ')}
                </p>
              )}
            </div>
          </article>
        </Reveal>
      ))}
    </div>

    <Reveal className="mt-12">
      <h3 className="font-mono text-xs uppercase tracking-label text-muted">Built with</h3>
      <TechChips tech={tech} />
    </Reveal>
  </Section>
);

export default SelectedWork;
