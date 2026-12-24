import { AnekDevanagari_500Medium } from '@expo-google-fonts/anek-devanagari/500Medium';
import { AnekDevanagari_700Bold } from '@expo-google-fonts/anek-devanagari/700Bold';
import { AnekDevanagari_800ExtraBold } from '@expo-google-fonts/anek-devanagari/800ExtraBold';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold';
import { Rubik_900Black } from '@expo-google-fonts/rubik/900Black';
import { loadAsync } from 'expo-font';
import { Platform } from 'react-native';

// A need is yellow, an offer is blue, and where the two meet is green.
// Colour means the same thing on every screen.
export const color = {
  need: '#FFCC1D',
  offer: '#2447F9',
  together: '#35D07F',
  fixed: '#12965A', // the same green, dark enough to stand out on white
  ink: '#16182F',
  quiet: '#555975',
  line: '#D5D8E4',
  ground: '#F0F1F5',
  paper: '#FFFFFF',
};

/** Readable text colour on each of the three. */
export const on = { need: color.ink, offer: color.paper, together: color.ink };

/** An answer has the colour of the other side: a blue button on a yellow post. */
export const other = { need: 'offer', offer: 'need' } as const;

export type Weight = 'regular' | 'bold' | 'heavy';

// Rubik covers Latin and Arabic. Hindi gets its own typeface.
const rubik = { regular: 'Rubik_500Medium', bold: 'Rubik_700Bold', heavy: 'Rubik_900Black' };
const anek = { regular: 'AnekDevanagari_500Medium', bold: 'AnekDevanagari_700Bold', heavy: 'AnekDevanagari_800ExtraBold' };
const anekFiles = { AnekDevanagari_500Medium, AnekDevanagari_700Bold, AnekDevanagari_800ExtraBold };

// On the web Hindi is only downloaded by people who need it (1.2 MB).
export const startupFonts = { Rubik_500Medium, Rubik_700Bold, Rubik_900Black, ...(Platform.OS !== 'web' && anekFiles) };
let hindi: Promise<void> | undefined;
export const loadHindi = () => { hindi ??= loadAsync(anekFiles).catch(() => { hindi = undefined; }); };

export function font(weight: Weight, lang: string) {
  const [first, second] = lang === 'hi' ? [anek, rubik] : [rubik, anek];
  return Platform.OS === 'web' ? `${first[weight]}, ${second[weight]}, system-ui, sans-serif` : first[weight];
}
