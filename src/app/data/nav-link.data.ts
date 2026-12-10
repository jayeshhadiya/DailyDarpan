import { latestQuizPath, monthlyPagePath } from '@content/content';

export interface NavLink {
  // Key of the link text in STRINGS.
  label: 'navHome' | 'navToday' | 'navMonthly' | 'navMock' | 'navAbout';
  // English (default) path; LangService.path() adds /gu for Gujarati.
  path: string;
}

// "Latest quiz" always points at the newest day, "Monthly" at the newest ready PDF.
const navLinkData: NavLink[] = [
  { label: 'navHome', path: '/' },
  ...(latestQuizPath !== '/' ? [{ label: 'navToday' as const, path: latestQuizPath }] : []),
  ...(monthlyPagePath ? [{ label: 'navMonthly' as const, path: monthlyPagePath }] : []),
  ...(latestQuizPath !== '/' ? [{ label: 'navMock' as const, path: '/mock-test' }] : []),
  { label: 'navAbout', path: '/about' },
];

export default navLinkData;
