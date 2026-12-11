/** Hands a file to the visitor in a browser: a normal download. */
export async function deliverFile(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
): Promise<void> {
  const blob = new Blob([bytes as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Reads a picked file's text in a browser. */
export async function readPickedText(asset: { uri: string; file?: File }): Promise<string> {
  if (asset.file) return asset.file.text();
  return (await fetch(asset.uri)).text();
}
