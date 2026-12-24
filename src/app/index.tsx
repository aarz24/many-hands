import { Board } from '@/components/Board';
import { Welcome } from '@/components/Welcome';
import { useStore } from '@/lib/store';

export default function Home() {
  return useStore((state) => state.session) ? <Board /> : <Welcome />;
}
