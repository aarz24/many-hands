import type { Lang } from '@/i18n';

export type Kind = 'need' | 'offer';
export type Status = 'open' | 'helping' | 'done';
export type Action = 'help' | 'done' | 'reopen';

export type Group = { id: string; name: string; code: string; done: number };
export type Member = { id: string; name: string; lang: Lang };

type Written = {
  id: string;
  author: string;
  lang: Lang;
  body: string;
  /** Text by language. An empty string means nobody could translate it. */
  translations: Partial<Record<Lang, string>> | null;
  created: string;
};
export type Post = Written & {
  group: string; kind: Kind; status: Status; helper: string; item: string;
  /** The name of its photo on the server, or anything at all while it still has to be sent. */
  photo?: string;
};
export type Reply = Written & { post: string };

/** Something this device still has to tell the server. */
export type Job = { id: string; failed?: boolean } & (
  | { type: 'posts'; record: Post }
  | { type: 'replies'; record: Reply }
  | { type: 'act'; post: string; action: Action }
  | { type: 'delete'; post: string }
);

export type Delivery = { delivery?: 'waiting' | 'failed' };
