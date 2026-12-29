export const layouts = {
  editorial: 'Editorial',
  timeline: 'Timeline',
  dossier: 'Dossier',
  toolkit: 'Skills first',
  portrait: 'Portrait',
  chapters: 'Chapters',
  highlights: 'Highlights',
  ledger: 'Ledger',
  index: 'Quick view',
  panels: 'Panels',
} as const;
export type ResumeLayout = keyof typeof layouts;

export { jobs, skills, schools, email, summary } from '../../../src/data/resume';
