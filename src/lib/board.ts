import type { Delivery, Job, Post, Reply } from './types';

// What people see is what the server says, plus whatever they did that has not
// reached it yet. Keeping the two apart means a refresh can never lose a message
// that was written without signal.

type ById<T> = Record<string, T>;

export function boardPosts(posts: ById<Post>, outbox: Job[], me: string): (Post & Delivery)[] {
  const view: ById<Post & Delivery> = { ...posts };
  for (const job of outbox) {
    if (job.type === 'posts') {
      view[job.id] = { ...job.record, delivery: job.failed ? 'failed' : 'waiting' };
    } else if (job.type === 'delete') {
      delete view[job.post];
    } else if (job.type === 'act') {
      const post = view[job.post];
      if (!post) continue;
      const change = {
        help: { status: 'helping', helper: me },
        done: { status: 'done' },
        reopen: { status: 'open', helper: '' },
      } as const;
      view[job.post] = { ...post, ...change[job.action], delivery: post.delivery ?? 'waiting' };
    }
  }
  // Newest first, with finished posts at the end.
  const finished = (post: Post) => Number(post.status === 'done');
  return Object.values(view).sort((a, b) => finished(a) - finished(b) || b.created.localeCompare(a.created));
}

export function postReplies(replies: ById<Reply>, outbox: Job[], post: string): (Reply & Delivery)[] {
  const view: ById<Reply & Delivery> = { ...replies };
  for (const job of outbox) {
    if (job.type === 'replies') view[job.id] = { ...job.record, delivery: job.failed ? 'failed' : 'waiting' };
  }
  return Object.values(view).filter((reply) => reply.post === post).sort((a, b) => a.created.localeCompare(b.created));
}

/** Read an invite however it arrives: a scanned link, or a code typed with or without the dash. */
export function parseInvite(text: string): { code: string; server?: string } {
  const link = text.trim().match(/^(https?:\/\/[^/\s]+)\/j\/([A-Za-z0-9-]+)/i);
  const code = (link?.[2] ?? text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return link ? { code, server: link[1] } : { code };
}

export const showCode = (code: string) => (code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

export const newId = () =>
  Array.from({ length: 15 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
