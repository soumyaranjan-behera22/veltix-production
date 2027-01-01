import { createRoot } from 'react-dom/client';

import App from './App';

import './index.css';

// A refresh always starts again at the hero, with every animation fresh.
// Browsers otherwise jump back to where you were, or to the #section in the address.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
if (visit?.type === 'reload') {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
}

createRoot(document.getElementById('root')!).render(<App />);
