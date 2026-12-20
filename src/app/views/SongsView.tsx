import { useState } from 'preact/hooks';
import { searchSongs, sortSongs, type SongSort } from '../../domain/song';
import { fmtBpm } from '../format';
import { useQuery } from '../hooks';

export function SongsView() {
  const songs = useQuery((d) => d.songs.list(), ['songs']);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SongSort>('title');
  const visible = songs ? sortSongs(searchSongs(songs, query), sort) : [];
  return (
    <div class="view">
      <header class="page-header">
        <h1>Repertorio</h1>
        <a class="btn btn-primary" href="#/songs/new">
          + Nuovo brano
        </a>
      </header>
      <input class="search" type="search" placeholder="Cerca titolo o artista" aria-label="Cerca brani" value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
      <div class="segmented" role="group" aria-label="Ordina per">
        <button type="button" aria-pressed={sort === 'title'} onClick={() => setSort('title')}>
          Titolo
        </button>
        <button type="button" aria-pressed={sort === 'bpm'} onClick={() => setSort('bpm')}>
          BPM
        </button>
      </div>
      {songs && songs.length === 0 && (
        <p class="empty">
          Nessun brano. Aggiungi il primo con «Nuovo brano»
          <br />
          oppure importa un CSV da Impostazioni → Dati.
        </p>
      )}
      {songs && songs.length > 0 && visible.length === 0 && <p class="empty">Nessun brano corrisponde a «{query}».</p>}
      <ul class="list">
        {visible.map((s) => (
          <li key={s.id}>
            <a class="item" href={`#/songs/${s.id}`}>
              <div class="item-main">
                <div class="item-title">{s.title}</div>
                <div class="item-sub">
                  {[s.artist, s.timeSignature, s.sections.length ? `${s.sections.length} sezioni` : ''].filter(Boolean).join(' · ')}
                </div>
              </div>
              <span class="item-bpm">{fmtBpm(s.bpm)}</span>
            </a>
          </li>
        ))}
      </ul>
      {songs && songs.length > 0 && <p class="muted small" style={{ textAlign: 'center' }}>{songs.length} brani</p>}
    </div>
  );
}
