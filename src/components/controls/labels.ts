import type { Category, Tag } from '../../schema';

export const CATEGORY_LABEL: Record<Category, string> = {
  file: 'File',
  remote: 'Remote',
  mail: 'Mail',
  db: 'DB',
  network: 'Network',
  dir: 'Dir',
  web: 'Web',
  internal: 'Internal',
};

export const TAG_LABEL: Record<Tag, string> = {
  scan: 'Scan',
  banner: 'Banner',
  anon: 'Anonymous',
  login: 'Login',
  'user-enum': 'User enum',
  download: 'Download',
  upload: 'Upload',
  brute: 'Brute/spray',
  config: 'Config review',
};
