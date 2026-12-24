// The photo that goes with a post, in the iPhone and Android apps. photos.ts does the same on the web.
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';

export type Photo = { uri: string; file: File };

const LONGEST = 1280;
const asPhoto = (file: File): Photo => ({ uri: file.uri, file });

export const hasCamera = true;

export async function pickPhoto(camera: boolean, chosen: () => void): Promise<Photo | null> {
  if (camera && !(await requestCameraPermissionsAsync()).granted) throw new Error('No camera');
  const original = (await (camera ? launchCameraAsync : launchImageLibraryAsync)({ mediaTypes: 'images' })).assets?.[0];
  if (!original) return null;
  chosen();
  // Android copies the hidden details, such as where it was taken, into what it hands over.
  // Saving the picture again leaves them behind.
  const { uri, width, height } = original;
  const longest = Math.min(LONGEST, Math.max(width, height));
  const small = await ImageManipulator.manipulate(uri).resize(width > height ? { width: longest } : { height: longest }).renderAsync();
  return asPhoto(new File((await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 })).uri));
}

export async function downloadPhoto(url: string): Promise<Photo> {
  return asPhoto(await File.downloadFileAsync(url, Paths.cache, { idempotent: true })); // the server gives each photo a name of its own
}

// ---------------------------------------------------------------- kept on this device, by post

const folder = new Directory(Paths.document, 'photos');
const place = (id: string) => new File(folder, `${id}.jpg`);

export async function keepPhoto(id: string, { file }: Photo) {
  folder.create({ idempotent: true, intermediates: true });
  file.moveSync(place(id), { overwrite: true }); // not a copy: one would stay behind
}

export async function findPhoto(id: string): Promise<Photo | null> {
  return place(id).exists ? asPhoto(place(id)) : null;
}

export async function tidyPhotos(needed: (id: string) => boolean) {
  if (!folder.exists) return;
  for (const file of folder.list()) if (!needed(file.name.replace('.jpg', ''))) file.delete();
}
