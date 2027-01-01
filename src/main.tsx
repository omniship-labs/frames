import { createRoot } from 'react-dom/client';
import './ui/base.less';
import { App } from './ui/App.tsx';

createRoot(document.getElementById('app')!).render(<App />);
