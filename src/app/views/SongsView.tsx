import { useState } from 'preact/hooks';
import { ChevronRight, FileUp, Music, Plus, Search } from 'lucide-preact';
import { searchSongs, sortSongs, type SongSort } from '../../domain/song';
import { fmtBpm, plural } from '../format';
import { useQuery } from '../hooks';
import { AppBar } from '../ui/AppBar';
import { EmptyState } from '../ui/EmptyState';

export function SongsView() {
  const songs = useQuery((d) => d.songs.list(), ['songs']);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SongSort>('title');
  const visible = songs ? sortSongs(searchSongs(songs, query), sort) : [];
  return (
    <div class="view">
      <AppBar title="Repertorio">
        <a class="btn btn-accent btn-pill btn-sm" href="#/songs/new">
          <Plus size={18} /> Nuovo
        </a>
      </AppBar>
      {songs && songs.length === 0 && (
        <EmptyState
          icon={<Music size={30} />}
          title="Il repertorio è vuoto"
          actions={
            <>
              <a class="btn btn-accent btn-pill" href="#/songs/new">
                <Plus size={18} /> Nuovo brano
              </a>
              <a class="btn btn-pill" href="#/settings">
                <FileUp size={18} /> Importa da CSV
              </a>
            </>
          }
        >
          Aggiungi i brani con il loro BPM: l'app li userà come target durante il live e nelle scalette.
        </EmptyState>
      )}
      {songs && songs.length > 0 && (
        <>
          <div class="stack-sm">
            <label class="row" style={{ position: 'relative' }}>
              <Search size={18} class="faint" style={{ position: 'absolute', left: '0.9rem', pointerEvents: 'none' }} />
              <input
                type="search"
                placeholder="Cerca titolo o artista"
                aria-label="Cerca brani"
                value={query}
                style={{ paddingLeft: '2.6rem' }}
                onInput={(e) => setQuery(e.currentTarget.value)}
              />
            </label>
            <div class="row">
              <span class="spacer muted small">{query ? `${visible.length} di ${songs.length}` : plural(songs.length, 'brano', 'brani')}</span>
              <div class="segmented" role="group" aria-label="Ordina per" style={{ minWidth: '11rem' }}>
                <button type="button" aria-pressed={sort === 'title'} onClick={() => setSort('title')}>
                  A–Z
                </button>
                <button type="button" aria-pressed={sort === 'bpm'} onClick={() => setSort('bpm')}>
                  BPM
                </button>
              </div>
            </div>
          </div>
          {visible.length === 0 ? (
            <p class="center muted" style={{ padding: '2rem 1rem' }}>
              Nessun brano corrisponde a «{query}».
            </p>
          ) : (
            <ul class="list">
              {visible.map((s) => (
                <li key={s.id}>
                  <a class="item" href={`#/songs/${s.id}`}>
                    <span class="lead lead-bpm" aria-label={`${fmtBpm(s.bpm)} BPM`}>
                      <b>{fmtBpm(s.bpm)}</b>
                      <small>bpm</small>
                    </span>
                    <div class="item-main">
                      <div class="item-title">{s.title}</div>
                      <div class="item-sub">
                        {[s.artist, s.timeSignature, s.key, s.sections.length ? plural(s.sections.length, 'sezione', 'sezioni') : ''].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <ChevronRight size={20} class="chev" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
