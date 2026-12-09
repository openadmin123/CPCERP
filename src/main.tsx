import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { reportClientError } from './api';
import './index.css';

window.addEventListener('error', (event) => {
  reportClientError('browser', event.message || 'Uncaught browser error', {
    stack: event.error instanceof Error ? event.error.stack : undefined,
    url: event.filename
  });
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  reportClientError(
    'unhandledrejection',
    reason instanceof Error ? reason.message : String(reason),
    { stack: reason instanceof Error ? reason.stack : undefined }
  );
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
