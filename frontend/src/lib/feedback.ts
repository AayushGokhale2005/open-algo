import type { Profile } from './api';
export const feedbackLabels: Record<Profile['feedback'][number]['kind'], string> = {
  more: 'More like this',
  less: 'Less like this',
  'too-basic': 'Too basic',
  'too-advanced': 'Too advanced',
  known: 'Already know this',
  irrelevant: 'Not relevant',
  later: 'Interesting, but not now',
  discovery: 'Great discovery',
};
