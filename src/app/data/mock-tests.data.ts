import { Lang } from '@i18n/strings';

// Exam-wise mock tests, shown on the home page under the current affairs mock test.
// An entry without `path` shows as "Coming soon". When an exam's test is ready, build its page,
// add its route in app.routes.ts and set `path` here (the English address; /gu is added for Gujarati).
export interface ExamMockTest {
  id: string;
  // Shown in a tinted square on the card.
  icon: string;
  name: Record<Lang, string>;
  text: Record<Lang, string>;
  path?: string;
}

const examMockTests: ExamMockTest[] = [
  {
    id: 'gpsc',
    icon: '🏛️',
    name: { en: 'GPSC Class 1–2 Prelims', gu: 'GPSC વર્ગ 1–2 પ્રિલિમ્સ' },
    text: { en: 'General studies with Gujarat and national current affairs.', gu: 'ગુજરાત અને રાષ્ટ્રીય કરન્ટ અફેર્સ સાથે સામાન્ય અભ્યાસ.' },
  },
  {
    id: 'gsssb',
    icon: '📋',
    name: { en: 'GSSSB & Gujarat Police', gu: 'GSSSB અને ગુજરાત પોલીસ' },
    text: { en: 'Talati, Bin Sachivalay, Junior Clerk, LRD and PSI pattern.', gu: 'તલાટી, બિન સચિવાલય, જુનિયર ક્લાર્ક, LRD અને PSI પેટર્ન.' },
  },
  {
    id: 'upsc',
    icon: '📖',
    name: { en: 'UPSC Prelims', gu: 'UPSC પ્રિલિમ્સ' },
    text: { en: 'GS Paper I style questions on current events.', gu: 'વર્તમાન ઘટનાઓ પર GS પેપર I શૈલીના પ્રશ્નો.' },
  },
  {
    id: 'ssc',
    icon: '📝',
    name: { en: 'SSC CGL / CHSL', gu: 'SSC CGL / CHSL' },
    text: { en: 'General awareness section, exam timing.', gu: 'જનરલ અવેરનેસ વિભાગ, પરીક્ષા જેટલા સમયમાં.' },
  },
  {
    id: 'banking',
    icon: '🏦',
    name: { en: 'Banking (IBPS, SBI)', gu: 'બેંકિંગ (IBPS, SBI)' },
    text: { en: 'Banking, economy and financial awareness.', gu: 'બેંકિંગ, અર્થતંત્ર અને નાણાકીય જાગૃતિ.' },
  },
];

export default examMockTests;
