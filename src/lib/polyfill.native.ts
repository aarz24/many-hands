import EventSource from 'react-native-sse';

// PocketBase uses it for live updates, and React Native does not include one.
globalThis.EventSource ??= EventSource as unknown as typeof globalThis.EventSource;
