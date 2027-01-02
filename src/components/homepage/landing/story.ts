/**
 * The landing tells one story in eight stops: the headline, six chapters, and
 * where things stand today. Each stop has a sculpture of the same index in
 * shapes.ts, so the order here and the order there must match.
 *
 * Every chapter adds one skill that the next one builds on: listening, building,
 * selling, measuring, persuading, scaling with AI, and leading. The last chapter returns
 * to the first, so change them as a set.
 *
 * Visitors can land on any chapter from the timeline, so each one must also make
 * sense alone: name the employer and the product, and never lean on the one before.
 */
export type Chapter = {
  id: string;
  /** Timeline label. */
  year: string;
  place: string;
  title: string;
  body: string;
  skills: string[];
};

/**
 * Share of the way to the first chapter that the landing stays up. The crew plugs
 * in by itself at the first touch of the scroll, and the rest is for the smile.
 */
export const WAKE = 0.46;

export const chapters: Chapter[] = [
  {
    id: 'story-2016',
    year: '2016',
    place: 'IT Help Desk',
    title: 'It started with a call for help.',
    body: 'I was the first line of IT support at Everett Community College. The problem people describe is rarely the whole problem, and finding the real one is still where I start.',
    skills: ['Troubleshooting', 'User support'],
  },
  {
    id: 'story-2019',
    year: '2019',
    place: 'Web Developer',
    title: 'I built what people needed.',
    body: 'As a web developer at Everett Community College, I found the work that slowed people down and built software to fix it, from a barcode inventory system to a student ID migration across dozens of databases.',
    skills: ['JavaScript', 'PHP', 'SQL Server', 'Linux'],
  },
  {
    id: 'story-2023',
    year: '2023',
    place: 'Software Engineer, M3 USA',
    title: 'The chat that closed the deal.',
    body: 'I spearheaded an interactive chat product for MDLinx, a news site for physicians, and it unlocked high six figures in deals. I also shipped a medical quiz on a fixed deadline, which protected a pre-sold sponsorship.',
    skills: ['TypeScript', 'React', 'Next.js'],
  },
  {
    id: 'story-2024',
    year: '2024',
    place: 'Promoted to Senior',
    title: 'No more guessing what works.',
    body: 'MDLinx, a news site for physicians, had never run an A/B test. I evaluated the platform, built it into the site, and shipped the first experiment. Now the product team launches tests without an engineer.',
    skills: ['GrowthBook', 'Next.js', 'Snowflake'],
  },
  {
    id: 'story-2025',
    year: '2025',
    place: 'Claude Code at M3 USA',
    title: 'I sold the room on AI.',
    body: 'I wrote the budget proposal, showed leadership a 30-minute prototype, and won my team and the wider organization over to Claude Code. I also reworked our AI prompts and cut content generation time in half.',
    skills: ['Claude Code', 'AI agents', 'Leadership'],
  },
  {
    id: 'story-2026',
    year: '2026',
    place: 'Medical Matchup',
    title: 'A game that runs without me.',
    body: 'I built Medical Matchup, a daily medical puzzle game, end to end within a month. Loyal players have since tripled, and my AI agent keeps new puzzles coming.',
    skills: ['AI agents', 'UX', 'Next.js'],
  },
  {
    id: 'story-today',
    year: 'Today',
    place: 'Team Lead',
    title: 'Now I lead people and agents.',
    body: 'I lead the engineers who build MDLinx, a news site for physicians. Deploys went from 47 minutes to 7, and open security findings fell by roughly 90%.',
    skills: ['Leadership', 'AI agents', 'Product sense'],
  },
];
