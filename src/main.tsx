import { createRoot } from 'react-dom/client';
import '@omniship-labs/design-beacon/styles.css';
import './ui/base.less';
import { fill } from './catalog.ts';
import { createEngine } from './engine.ts';
import { fetchCatalog } from './load.ts';
import { App } from './ui/App.tsx';

const root = createRoot(document.getElementById('app')!);
const index = document.querySelector<HTMLMetaElement>('meta[name=catalog]')!.content;
fetchCatalog(new URL(index, document.baseURI)).then(
  (catalog) => {
    fill(catalog);
    root.render(<App engine={createEngine(catalog)} />);
  },
  () => root.render(<p role="alert">The catalog didn't load. Reload the page to try again.</p>),
);
