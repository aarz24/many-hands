import { useCallback } from 'react';
import { useStore } from './store';
import { useT } from './useT';

/** What to call someone: "You", their nickname, or "A neighbour" if they left it empty. */
export function useName() {
  const t = useT();
  const me = useStore((state) => state.session?.member);
  const members = useStore((state) => state.members);
  return useCallback((id: string) => (id === me ? t('you') : members[id]?.name || t('neighbour')), [me, members, t]);
}
