import { useMemo } from 'react';
import { boardPosts } from './board';
import { matches } from './match';
import { useStore } from './store';
import type { Post } from './types';

/** Neighbours' posts that go with this one. Only for your own: for anyone else's there is nothing for you to do about it. */
export function useMatches(post: Post) {
  const me = useStore((state) => state.session?.member ?? '');
  const posts = useStore((state) => state.posts);
  const outbox = useStore((state) => state.outbox);
  return useMemo(() => (post.author === me ? matches(post, boardPosts(posts, outbox, me)) : []), [post, posts, outbox, me]);
}
