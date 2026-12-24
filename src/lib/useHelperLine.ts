import { useStore } from './store';
import type { Post } from './types';
import { useName } from './useName';
import { useT } from './useT';

/** Who took this on. For a need they are helping. For an offer they said yes to it. */
export function useHelperLine({ kind, helper }: Post) {
  const t = useT();
  const name = useName();
  const me = useStore((state) => state.session?.member);
  if (helper === me) return t(kind === 'need' ? 'youAreHelping' : 'youSaidYes');
  return t(kind === 'need' ? 'isHelping' : 'saidYes', { name: name(helper) });
}
