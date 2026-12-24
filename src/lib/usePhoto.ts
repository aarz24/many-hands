import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { useStore } from './store';
import { loadPhoto } from './sync';
import type { Post } from './types';

/** A post's photo, once it is on this device, and its shape: width divided by height. */
export function usePhoto(post: Post) {
  const online = useStore((state) => state.online);
  const [photo, setPhoto] = useState<{ uri: string; shape: number } | null>(null);
  const [tries, setTries] = useState(0);
  const needed = Boolean(post.photo) && !photo;
  useEffect(() => {
    if (!needed) return;
    let looking = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => { if (looking) timer = setTimeout(() => setTries((n) => n + 1), 5000); };
    loadPhoto(post).then((uri) => Image.getSize(uri, (width, height) => { if (looking) setPhoto({ uri, shape: width / height }); }, later), later);
    return () => { looking = false; clearTimeout(timer); };
    // The rest of the post changes when translations arrive. The photo never does.
  }, [post.id, needed, online, tries]);
  return photo;
}
