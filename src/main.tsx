import './styles.css';
import { render } from 'preact';
import { App } from './app/App';
import { bootData } from './app/services/data';
import { initPwa } from './app/services/pwa';
import './app/services/target';

const root = document.getElementById('root')!;

bootData()
  .then(() => {
    render(<App />, root);
    initPwa();
  })
  .catch((err) => {
    root.textContent = `Errore di avvio: ${String(err)}`;
  });
