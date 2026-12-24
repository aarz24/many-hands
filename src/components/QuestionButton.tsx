import type { useDraft } from '@/lib/useDraft';
import { useT } from '@/lib/useT';
import { color } from '@/theme';
import { Button } from './Button';

/** Under spoken words that may be a question. One tap adds the mark, another takes it back. */
export function QuestionButton({ question, fill }: { question: ReturnType<typeof useDraft>['question']; fill: string }) {
  const t = useT();
  if (!question) return null;
  return (
    <Button
      small
      checked={question.on}
      icon={question.on ? 'check' : 'question'}
      label={t('isQuestion')}
      onPress={question.flip}
      fill={question.on ? color.ink : fill}
      text={question.on ? color.paper : color.ink}
      style={{ alignSelf: 'flex-start' }}
    />
  );
}
