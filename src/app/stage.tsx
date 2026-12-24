import { Redirect } from 'expo-router';

// The presenter's page only exists on the web. See stage.web.tsx.
export default function Stage() {
  return <Redirect href="/" />;
}
