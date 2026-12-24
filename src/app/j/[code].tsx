import { Redirect, useLocalSearchParams } from 'expo-router';
import { Welcome } from '@/components/Welcome';
import { useStore } from '@/lib/store';

/** Where a scanned invite lands. */
export default function Invited() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const group = useStore((state) => state.group);
  if (group?.code === code) return <Redirect href="/" />;
  return <Welcome invite={code} />;
}
