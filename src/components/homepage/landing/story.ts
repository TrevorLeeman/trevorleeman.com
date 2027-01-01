/**
 * The landing tells one story in eight stops: the name, six chapters, and
 * where things stand today. Each stop has a sculpture of the same index in
 * shapes.ts, so the order here and the order there must match.
 *
 * Every chapter adds one skill that the next one builds on: listening, building,
 * selling, measuring, delivering, scaling with AI, and leading. The last chapter returns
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
  /** Its sculpture does something of its own, so it gets more scroll on either side. */
  lingers?: boolean;
};

export const chapters: Chapter[] = [
  {
    id: 'story-2016',
    year: '2016',
    place: 'IT Help Desk',
    title: 'It started with a call for help.',
    body: 'I was the first line of IT support at Everett Community College. The problem people describe is rarely the whole problem, and finding the real one is still where I start.',
    skills: ['Troubleshooting', 'User support'],
    lingers: true,
  },
  {
    id: 'story-2019',
    year: '2019',
    place: 'Web Developer',
    title: 'I built what people needed.',
    body: 'As a web developer at Everett Community College, I found the work that slowed people down and built software to fix it, from a barcode inventory system to a student ID migration across dozens of databases.',
    skills: ['JavaScript', 'PHP', 'SQL Server', 'Linux'],
    lingers: true,
  },
  {
    id: 'story-2023',
    year: '2023',
    place: 'Software Engineer, M3 USA',
    title: 'Products that close deals.',
    body: 'For MDLinx, a news site for physicians, I spearheaded an interactive chat product that unlocked high six figures in deals. I also shipped a medical quiz on a fixed deadline, with its sponsorship already sold.',
    skills: ['TypeScript', 'React', 'Next.js'],
    lingers: true,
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
    place: 'SmartestDoc',
    title: 'On target the first time.',
    body: 'I built the sponsored version of SmartestDoc, the medical quiz on MDLinx, end to end: questions, scheduling, stats, ads, and email. Its first campaign met the delivery targets in the contract.',
    skills: ['Next.js', 'AWS Lambda', 'Google Ad Manager'],
    lingers: true,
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
    body: 'I lead the engineers who build MDLinx, a news site for physicians. I moved the team to Claude Code and cut deploys from 47 minutes to 7.',
    skills: ['Leadership', 'AI agents', 'Product sense'],
  },
];
