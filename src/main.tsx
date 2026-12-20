import './styles.css';
import { render } from 'preact';
import { App } from './app/App';
import { bootData } from './app/services/data';
import { initLive } from './app/services/live';
import { initPwa } from './app/services/pwa';
import './app/services/target';
import { loadFonts } from './app/ui/fonts';

loadFonts();

const root = document.getElementById('root')!;

bootData()
  .then(initLive)
  .then(() => {
    render(<App />, root);
    initPwa();
  })
  .catch((err) => {
    root.textContent = `Errore di avvio: ${String(err)}`;
  });
