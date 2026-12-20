import type { JSX } from 'preact';
import { Banners, MiniBar, NavBar, ToastView } from './components/Shell';
import { route } from './router';
import { audio } from './services/audio';
import { LiveView } from './views/LiveView';
import { Placeholder } from './views/Placeholder';
import { SettingsView } from './views/SettingsView';

function renderRoute(segments: string[]): JSX.Element {
  switch (segments[0]) {
    case 'live':
      return <LiveView />;
    case 'songs':
      return <Placeholder title="Repertorio" />;
    case 'setlists':
      return <Placeholder title="Scalette" />;
    case 'history':
    case 'stats':
      return <Placeholder title="Storico" />;
    case 'settings':
      return <SettingsView />;
    default:
      return <LiveView />;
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
