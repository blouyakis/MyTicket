import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * Hands a file to the mariner on a phone: saves it to the app's cache, then opens the share sheet
 * (Save to Files, Mail, Messages, AirDrop, Drive...).
 */
export async function deliverFile(bytes: Uint8Array, filename: string, mimeType: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename, UTI: mimeType === 'application/pdf' ? 'com.adobe.pdf' : 'public.jpeg' });
}

/** Reads a picked file's text on a phone. */
export async function readPickedText(asset: { uri: string }): Promise<string> {
  return new File(asset.uri).text();
}
