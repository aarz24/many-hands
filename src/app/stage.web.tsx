import PocketBase, { BaseAuthStore, type RecordModel } from 'pocketbase';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Logo } from '@/components/Logo';
import { Qr } from '@/components/Qr';
import { LANGUAGES, type Lang } from '@/i18n';
import { newId, showCode } from '@/lib/board';
import { nobody, storageKey, type Saved } from '@/lib/store';
import { homeServer } from '@/lib/sync';
import type { Group } from '@/lib/types';
import { color } from '@/theme';

// For presenting alone: two real phones' worth of the app side by side, talking
// through the real server, plus a code so the audience can join in.

type Seat = { id: 'seat-a' | 'seat-b'; name: string; lang: Lang };
type Show = { group: Group; seats: Seat[]; link: string; token: string };

const SEATS: Seat[] = [{ id: 'seat-a', name: 'Sari', lang: 'id' }, { id: 'seat-b', name: 'Ben', lang: 'en' }];
const SHOW_KEY = 'many-hands-stage';

// Written for the demo. They go through the same translator as everything else.
const EXAMPLES: { name: string; lang: Lang; kind: 'need' | 'offer'; body: string }[] = [
  { name: 'Omar', lang: 'ar', kind: 'offer', body: 'لدي حساء لأربعة أشخاص الليلة.' },
  { name: 'Ana', lang: 'es', kind: 'need', body: 'Necesito una escalera para el sábado.' },
  { name: 'Chantal', lang: 'fr', kind: 'offer', body: 'Je peux garder des enfants le mercredi après-midi.' },
];

const client = () => { const pb = new PocketBase(homeServer, new BaseAuthStore()); pb.autoCancellation(false); return pb; };
type Entry = { token: string; record: RecordModel; meta: { group: Group } };
const enter = (path: string, body: object) => client().send<Entry>(path, { method: 'POST', body });

function seat({ id, lang }: Seat, { token, record, meta }: Entry) {
  const saved: Saved = { ...nobody, lang, readAloud: false, group: meta.group, session: { server: homeServer, token, member: record.id } };
  localStorage.setItem(storageKey(id), JSON.stringify(saved));
}

async function newShow(): Promise<Show> {
  const [first, second] = SEATS as [Seat, Seat];
  const started = await enter('/api/mh/groups', { group: 'Melati 14', name: first.name, lang: first.lang });
  const { group } = started.meta;
  seat(first, started);
  seat(second, await enter('/api/mh/join', { code: group.code, name: second.name, lang: second.lang }));
  const { url } = await client().send<{ url: string }>('/api/mh/address', {}).catch(() => ({ url: '' }));
  const show = { group, seats: SEATS, link: `${url || homeServer}/j/${group.code}`, token: started.token };
  localStorage.setItem(SHOW_KEY, JSON.stringify(show));
  return show;
}

async function oldShow(): Promise<Show | null> {
  const show: Show | null = JSON.parse(localStorage.getItem(SHOW_KEY) ?? 'null');
  if (!show || JSON.stringify(show.seats) !== JSON.stringify(SEATS)) return null; // none yet, or from before an update changed who is in it
  const pb = client();
  pb.authStore.save(show.token);
  return pb.collection('groups').getOne(show.group.id).then(() => show, () => null); // the group may have been deleted since
}

const button: CSSProperties = { font: '700 16px Rubik_700Bold, system-ui', minHeight: 48, padding: '0 20px', borderRadius: 24, border: 0, cursor: 'pointer', background: color.paper, color: color.ink, whiteSpace: 'nowrap' };

export default function Stage() {
  const [show, setShow] = useState<Show | null>(null);
  const [problem, setProblem] = useState('');
  const [examples, setExamples] = useState<'none' | 'adding' | 'added'>('none');
  const starting = useRef(false);

  async function begin(fresh: boolean) {
    setProblem('');
    setShow(null);
    setExamples('none');
    try {
      setShow((!fresh && (await oldShow())) || (await newShow()));
    } catch {
      setProblem('The server is not answering. Is "npm start" running?');
    }
  }
  useEffect(() => {
    if (starting.current) return;
    starting.current = true;
    void begin(false);
  }, []);

  async function addExamples() {
    if (!show) return;
    setExamples('adding');
    try {
      for (const { name, lang, kind, body } of EXAMPLES) {
        const { token, record } = await enter('/api/mh/join', { code: show.group.code, name, lang });
        const pb = client();
        pb.authStore.save(token);
        await pb.collection('posts').create({ id: newId(), group: show.group.id, author: record.id, lang, kind, status: 'open', body });
      }
      setExamples('added');
    } catch {
      setExamples('none');
      setProblem('Could not add the examples. Try again in a minute.');
    }
  }

  return (
    <div dir="ltr" lang="en" style={{ position: 'fixed', inset: 0, background: color.ink, color: color.paper, display: 'flex', justifyContent: 'center', gap: 'clamp(16px, 4vw, 72px)', padding: 20, boxSizing: 'border-box', fontFamily: 'Rubik_500Medium, system-ui' }}>
      {show && <Phone key={`a${show.group.id}`} seat={show.seats[0]!} />}
      <div style={{ flex: '0 1 320px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, textAlign: 'center' }}>
        <Logo width={150} />
        {problem && <p role="alert" style={{ margin: 0, fontSize: 18 }}>{problem}</p>}
        {show && (
          <>
            <div style={{ background: color.paper, borderRadius: 28, padding: 16, lineHeight: 0 }}><Qr text={show.link} size={216} label="Invite code" /></div>
            <div style={{ font: '900 34px Rubik_900Black, system-ui', letterSpacing: 2 }}>{showCode(show.group.code)}</div>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.35 }}>
              {/\/\/(localhost|127\.0\.0\.1)/.test(show.link)
                ? 'This code only works on this computer. Set PUBLIC_URL to let phones join.'
                : 'Scan to join with your own phone, in your own language'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 8 }}>
              {examples !== 'added' && <button type="button" style={button} disabled={examples === 'adding'} onClick={() => void addExamples()}>Add example posts</button>}
              <button type="button" style={button} onClick={() => void begin(true)}>New group</button>
            </div>
          </>
        )}
        {problem && !show && <button type="button" style={button} onClick={() => void begin(false)}>Try again</button>}
      </div>
      {show && <Phone key={`b${show.group.id}`} seat={show.seats[1]!} />}
    </div>
  );
}

function Phone({ seat }: { seat: Seat }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [lang, setLang] = useState<Lang>(() => JSON.parse(localStorage.getItem(storageKey(seat.id)) ?? '{}').lang ?? seat.lang);
  const [cut, setCut] = useState(false);
  const tell = (manyHands: object) => frame.current?.contentWindow?.postMessage({ manyHands }, window.location.origin);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', width: 'min(390px, 32vw)', minWidth: 300 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <strong style={{ font: '900 24px Rubik_900Black, system-ui', flex: 1 }}>{seat.name}</strong>
        <select
          aria-label={`${seat.name}'s language`}
          value={lang}
          onChange={(event) => { const next = event.target.value as Lang; setLang(next); tell({ lang: next }); }}
          style={{ ...button, padding: '0 12px', minWidth: 0 }}
        >
          {LANGUAGES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </select>
        <button
          type="button"
          aria-pressed={cut}
          onClick={() => { setCut(!cut); tell({ cut: !cut }); }}
          style={{ ...button, background: cut ? color.need : color.paper }}
        >
          {cut ? 'Reconnect' : 'Cut signal'}
        </button>
      </div>
      <iframe
        ref={frame}
        name={seat.id}
        title={`${seat.name}'s phone`}
        src="/"
        allow="microphone; autoplay; clipboard-write"
        style={{ flex: 1, width: '100%', border: `10px solid ${cut ? color.need : '#2B2E4E'}`, borderRadius: 44, background: color.ground, boxSizing: 'border-box' }}
      />
    </div>
  );
}
