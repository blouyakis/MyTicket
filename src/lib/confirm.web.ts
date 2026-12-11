/** Asks a yes-or-no question with the browser's own dialog (React Native's Alert does nothing on the web). */
export async function confirmAction(
  title: string,
  message: string,
  _action: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof window.confirm !== 'function') return true;
  return window.confirm(title + '\n\n' + message);
}
