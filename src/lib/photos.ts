// The photo that goes with a post, on the web. Photos are far too big for localStorage, which
// holds everything else, so they have a place of their own on this device. photos.native.ts
// does the same for the iPhone and Android apps.
import { storageKey } from './store';

/** A small JPEG on this device: an address to show it from, and the file to send. */
export type Photo = { uri: string; file: Blob };

const LONGEST = 1280; // pixels. Enough to read a letter from, and about 200 KB

/** Phones offer their camera this way. On a computer there is only a file to choose. */
export const hasCamera = 'capture' in document.createElement('input');

/** Take or choose a photo. `chosen` is called while the small copy is being made. Null means they changed their mind. */
export async function pickPhoto(camera: boolean, chosen: () => void): Promise<Photo | null> {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.hidden = true;
  if (camera) input.setAttribute('capture', 'environment');
  document.body.append(input); // Safari may forget one that isn't on the page
  const original = await new Promise<File | undefined>((resolve) => {
    input.onchange = () => resolve(input.files?.[0]);
    input.oncancel = () => resolve(undefined);
    input.click();
  });
  input.remove();
  if (!original) return null;
  chosen();
  return smallCopy(original);
}

/** Drawing it again leaves behind what cameras hide in a photo, such as where and when it was taken. */
async function smallCopy(original: Blob): Promise<Photo> {
  const picture = new Image();
  const address = URL.createObjectURL(original);
  try {
    await new Promise((resolve, reject) => { picture.onload = resolve; picture.onerror = reject; picture.src = address; });
    const scale = Math.min(1, LONGEST / Math.max(picture.naturalWidth, picture.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
    const paper = canvas.getContext('2d')!;
    paper.fillStyle = '#fff'; // or whatever is see-through would turn black
    paper.fillRect(0, 0, canvas.width, canvas.height);
    paper.imageSmoothingQuality = 'high';
    paper.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const file = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture came out'))), 'image/jpeg', 0.7);
    });
    return asPhoto(file);
  } finally {
    URL.revokeObjectURL(address);
  }
}

const asPhoto = (content: BlobPart): Photo => {
  const file = new File([content], 'photo.jpg', { type: 'image/jpeg' });
  return { uri: URL.createObjectURL(file), file };
};

export async function downloadPhoto(url: string): Promise<Photo> {
  const giveUp = new AbortController();
  setTimeout(() => giveUp.abort(), 60_000); // a line can go quiet without saying so
  // "no-store", or the browser would keep a copy of its own after the post is gone.
  const response = await fetch(url, { cache: 'no-store', signal: giveUp.signal });
  if (!response.ok) throw new Error(`Photo: ${response.status}`);
  return asPhoto(await response.blob());
}

// ---------------------------------------------------------------- kept on this device, by post

const open = new Map<string, Photo>();

let database: Promise<IDBDatabase> | undefined;
async function stored<T>(mode: IDBTransactionMode, ask: (photos: IDBObjectStore) => IDBRequest<T>) {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(storageKey(), 1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const transaction = (await database).transaction('photos', mode);
  return new Promise<T>((resolve, reject) => {
    const request = ask(transaction.objectStore('photos'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function keepPhoto(id: string, photo: Photo) {
  open.set(id, photo);
  const bytes = await photo.file.arrayBuffer(); // Safari has been known to lose files kept here, but not bytes
  await stored('readwrite', (photos) => photos.put(bytes, id));
}

export async function findPhoto(id: string): Promise<Photo | null> {
  if (!open.has(id)) {
    const bytes = await stored<ArrayBuffer | undefined>('readonly', (photos) => photos.get(id));
    if (bytes) open.set(id, asPhoto(bytes));
  }
  return open.get(id) ?? null;
}

/** Forget every photo whose post is gone. */
export async function tidyPhotos(needed: (id: string) => boolean) {
  for (const [id, { uri }] of open) {
    if (needed(id)) continue;
    URL.revokeObjectURL(uri);
    open.delete(id);
  }
  for (const id of await stored('readonly', (photos) => photos.getAllKeys())) {
    if (!needed(String(id))) await stored('readwrite', (photos) => photos.delete(id));
  }
}
