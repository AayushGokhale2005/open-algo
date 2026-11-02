import type { Content } from './api';
export const sourceNames: Record<string, string> = {
  youtube: 'YouTube',
  'khan-academy': 'Khan Academy',
  'mit-ocw': 'MIT OpenCourseWare',
  substack: 'Substack',
  arxiv: 'arXiv',
  github: 'GitHub',
};
export const kindNames: Record<string, string> = {
  video: 'Video',
  article: 'Article',
  course: 'Course',
  paper: 'Paper',
  repository: 'Repository',
  podcast: 'Podcast',
};
export const sourceName = (content: Content) =>
  sourceNames[content.provider] ?? content.sourceLabel ?? content.provider;
export const actionLabel = (content: Content) =>
  ({
    video: 'Watch video',
    article: 'Read article',
    course: 'Open course',
    paper: 'Read paper',
    repository: 'Explore repository',
    podcast: 'Listen to podcast',
  })[content.kind ?? 'video'];
export function youtubePlayable(content: Content) {
  try {
    return (
      (content.kind ?? 'video') === 'video' &&
      /^[\w-]{11}$/.test(content.externalId) &&
      ['www.youtube.com', 'youtube.com', 'youtu.be'].includes(new URL(content.url).hostname)
    );
  } catch {
    return false;
  }
}
export function resourceHref(content: Content) {
  const prefix = (
    {
      video: 'video',
      article: 'read',
      paper: 'read',
      course: 'course',
      repository: 'repository',
      podcast: 'podcast',
    } as const
  )[content.kind ?? 'video'];
  return `/${prefix}/${encodeURIComponent(content.id)}`;
}
