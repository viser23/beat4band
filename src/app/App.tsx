import type { JSX } from 'preact';
import { Banners, MiniBar, NavBar, ToastView } from './components/Shell';
import { route } from './router';
import { audio } from './services/audio';
import { LiveView } from './views/LiveView';
import { Placeholder } from './views/Placeholder';
import { SetlistEditor } from './views/SetlistEditor';
import { SetlistsView } from './views/SetlistsView';
import { SettingsView } from './views/SettingsView';
import { SongEditor } from './views/SongEditor';
import { SongsView } from './views/SongsView';

function renderRoute(segments: string[]): JSX.Element {
  switch (segments[0]) {
    case 'live':
      return <LiveView segments={segments} />;
    case 'songs':
      return segments[1] ? <SongEditor key={segments[1]} id={segments[1]} /> : <SongsView />;
    case 'setlists':
      return segments[1] ? <SetlistEditor key={segments[1]} id={segments[1]} /> : <SetlistsView />;
    case 'history':
    case 'stats':
      return <Placeholder title="Storico" />;
    case 'settings':
      return <SettingsView />;
    default:
      return <LiveView segments={['live']} />;
  }
}

export function App() {
  const showMini = audio.running.value && route.value.segments[0] !== 'live';
  return (
    <div class={`app${showMini ? ' has-minibar' : ''}`}>
      <div class="view" style={{ paddingBottom: 0, gap: '0.5rem' }}>
        <Banners />
      </div>
      {renderRoute(route.value.segments)}
      <MiniBar />
      <ToastView />
      <NavBar />
    </div>
  );
}
