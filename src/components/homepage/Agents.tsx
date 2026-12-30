import Section from '../ui/Section';
import Eyebrow from '../ui/Eyebrow';
import Reveal from '../ui/Reveal';

const steps = [
  {
    title: 'Set the goal',
    approach:
      'An agent gets the problem, who it affects, and what a finished job looks like. Working out the steps is up to the agent.',
    practice:
      'The Medical Matchup agent works from written instructions and drafts a new puzzle every day. Nobody has to ask it to.',
  },
  {
    title: 'Build the guardrails',
    approach: 'I put the limits into the tools, so good habits hold even when nobody is watching.',
    practice:
      'The security tool I built allows one fix per pull request and starts with the most serious problems, so every change stays small and easy to review.',
  },
  {
    title: 'Ask for proof',
    approach: 'Work is finished when there is evidence I can check, so agents test their own work before I see it.',
    practice:
      'Every security fix arrives with validation results, a smoke-test report, and a risk score. Every puzzle goes to an editor before it goes live.',
  },
  {
    title: 'Own the result',
    approach:
      'I spend my time on the calls that need a person: whether it solves the right problem, how it feels to use, and what could go wrong.',
    practice:
      'This site was made this way. I set the direction, turned down the versions that felt wrong, and agents wrote the code.',
  },
];

const results = [
  {
    value: 'Half the time',
    label: 'to generate content, after I reworked our prompts against 40 before-and-after cases',
  },
  {
    value: 'One team, one tool',
    label: 'after I moved us to Claude Code, wrote the budget proposal, and showed leadership a 30-minute prototype',
  },
];

/** How agents are given room to work on their own, and what keeps that work dependable. */
const Agents = () => (
  <Section id="ai" labelledBy="ai-title">
    <Reveal>
      <Eyebrow>03 · Working with AI</Eyebrow>
      <h2
        id="ai-title"
        className="mt-5 max-w-[22em] font-display text-3xl font-bold tracking-tight text-ink [text-wrap:balance] sm:text-4xl"
      >
        I give AI agents a goal, and they come back with finished work.
      </h2>
      <p className="mt-6 max-w-[68ch] text-base leading-relaxed [text-wrap:balance] sm:text-lg">
        I’m all in on AI, and I hold it to the same standard as any other engineer on the team. Agents can take on real
        work without someone directing every step, as long as the system around them is built well. I build that system.
      </p>
    </Reveal>

    <ol className="mt-12 list-none divide-y divide-line border-y border-line">
      {steps.map((step, index) => (
        <Reveal
          key={step.title}
          as="li"
          delay={index * 0.05}
          className="grid gap-x-10 gap-y-3 py-8 md:grid-cols-[9.5rem_1fr_1fr]"
        >
          <h3 className="font-display text-lg font-semibold leading-snug text-ink">{step.title}</h3>
          <p className="max-w-[52ch] text-sm leading-relaxed [text-wrap:balance]">{step.approach}</p>
          <p className="max-w-[52ch] border-l border-signal/60 pl-4 text-sm leading-relaxed text-ink [text-wrap:balance]">
            {step.practice}
          </p>
        </Reveal>
      ))}
    </ol>

    <Reveal className="mt-8">
      <ul className="space-y-1.5">
        {results.map(result => (
          <li key={result.value} className="flex items-baseline gap-x-2.5 text-sm leading-relaxed">
            <span aria-hidden="true" className="text-signal">
              ▲
            </span>
            <span className="[text-wrap:balance]">
              <span className="whitespace-nowrap font-mono text-ink">{result.value}</span> {result.label}
            </span>
          </li>
        ))}
      </ul>
    </Reveal>
  </Section>
);

export default Agents;
