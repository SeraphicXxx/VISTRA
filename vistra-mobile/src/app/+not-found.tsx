import { Redirect } from "expo-router";

/**
 * Unknown deep links (e.g. a stale vistra:// path) fall back to the
 * onboarding screen instead of rendering a bare 404.
 */
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
