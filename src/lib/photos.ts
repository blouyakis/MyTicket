import { decode } from 'base64-arraybuffer';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { PHOTO_BUCKET, supabase } from './supabase';

/** A photo picked and shrunk on the device, ready to upload. */
export type PreparedPhoto = { previewUri: string; base64: string };

const MAX_SIDE = 1600;

/**
 * Lets the mariner take a photo or choose one, then shrinks it to at most 1600px on its long side as a JPEG,
 * so uploads are quick on a boat's patchy connection. Returns null if they cancel.
 */
export async function pickPhoto(source: 'camera' | 'library'): Promise<PreparedPhoto | null> {
  if (source === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted)
      throw new Error(
        'MyTicket needs camera access to take a photo. Turn it on in your phone’s Settings.',
      );
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result =
    source === 'camera' && Platform.OS !== 'web'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  const context = ImageManipulator.manipulate(asset.uri);
  const longSide = Math.max(asset.width || 0, asset.height || 0);
  if (!longSide || longSide > MAX_SIDE) {
    context.resize(
      (asset.width || 1) >= (asset.height || 0) ? { width: MAX_SIDE } : { height: MAX_SIDE },
    );
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.72, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) throw new Error('That photo couldn’t be read. Try a different one.');
  return { previewUri: saved.uri, base64: saved.base64 };
}

export function photoPathFor(userId: string, credentialId: string): string {
  return `${userId}/${credentialId}.jpg`;
}

export async function uploadPhoto(path: string, photo: PreparedPhoto): Promise<void> {
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, decode(photo.base64), {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) throw new Error('The photo didn’t upload. Check your connection and try again.');
  urlCache.delete(path);
}

export async function deletePhoto(path: string): Promise<void> {
  urlCache.delete(path);
  await supabase.storage.from(PHOTO_BUCKET).remove([path]);
}

/* Photos live in a private bucket, so they're shown through short-lived signed links. */
const urlCache = new Map<string, { url: string; expires: number }>();

/** Forgets every photo link, so nothing from one account is reused after logging out. */
export function clearPhotoCache() {
  urlCache.clear();
}

export async function photoUrl(path: string, bust?: string): Promise<string | null> {
  const key = path + (bust ? '?' + bust : '');
  const hit = urlCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return null;
  urlCache.set(key, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}

/** The photo's bytes, for the PDF. */
export async function photoBytes(path: string): Promise<Uint8Array | null> {
  const url = await photoUrl(path);
  if (!url) return null;
  const res = await fetch(url);
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
}
