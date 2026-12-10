import { router, type Href } from 'expo-router';

/**
 * Closes a sheet. Goes back when there's somewhere to go back to; otherwise (a page opened straight from a link
 * or refreshed in the browser) goes to the fallback, so the button never does nothing.
 */
export function closeSheet(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
