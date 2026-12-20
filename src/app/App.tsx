import type { JSX } from 'preact';
import { Banners, MiniBar, NavBar, ToastView } from './components/Shell';
import { route } from './router';
import { audio } from './services/audio';
import { LiveView } from './views/LiveView';
import { HistoryView, PerformanceView, SessionView } from './views/HistoryView';
import { SetlistEditor } from './views/SetlistEditor';
import { SetlistsView } from './views/SetlistsView';
import { SettingsView } from './views/SettingsView';
import { SongEditor } from './views/SongEditor';
import { SongsView } from './views/SongsView';
import { SongStatsView, StatsView } from './views/StatsView';

function renderRoute(segments: string[]): JSX.Element {
  switch (segments[0]) {
    case 'live':
      return <LiveView segments={segments} />;
    case 'songs':
      return segments[1] ? <SongEditor key={segments[1]} id={segments[1]} /> : <SongsView />;
    case 'setlists':
      return segments[1] ? <SetlistEditor key={segments[1]} id={segments[1]} /> : <SetlistsView />;
    case 'history':
      if (segments[2]) return <PerformanceView key={segments[2]} sessionId={segments[1]} id={segments[2]} />;
      return segments[1] ? <SessionView key={segments[1]} id={segments[1]} /> : <HistoryView />;
    case 'stats':
      return segments[1] === 'songs' && segments[2] ? <SongStatsView key={segments[2]} id={segments[2]} /> : <StatsView />;
    case 'settings':
      return <SettingsView />;
    default:
      return <LiveView segments={['live']} />;
  }
}

/** Screens with a fixed bar above the navigation (the toast must sit above it). */
function bottomBar(segments: string[]): string {
  if (segments[0] === 'live') return ' has-dock';
  if ((segments[0] === 'songs' || segments[0] === 'setlists') && segments[1] === 'new') return ' has-bar';
  if (segments[0] === 'songs' && segments[1]) return ' has-bar';
  return '';
}

export function App() {
  const segments = route.value.segments;
  const showMini = audio.running.value && segments[0] !== 'live';
  return (
    <div class={`app${showMini ? ' has-minibar' : ''}${bottomBar(segments)}`}>
      <div class="view" style={{ paddingBottom: 0 }}>
        <Banners />
      </div>
      {renderRoute(route.value.segments)}
      <MiniBar />
      <ToastView />
      <NavBar />
    </div>
  );
}
