import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';

// Recover automatically if a user has an older tab open during a new deploy
// and Vite fails to fetch a stale content-hashed JS/CSS chunk.
const RELOAD_GUARD_KEY = 'genz_lms_chunk_reload_guard';

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    if (!sessionStorage.getItem(RELOAD_GUARD_KEY)) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

// Clear the guard once the app boots cleanly so future deploys can also recover.
window.setTimeout(() => {
  try {
    sessionStorage.removeItem(RELOAD_GUARD_KEY);
  } catch {
    // ignore storage errors
  }
}, 5000);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
