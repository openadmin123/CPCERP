import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { reportClientError } from './api';
import './index.css';

const originalConsoleError = console.error.bind(console);
console.error = (...args) => {
  originalConsoleError(...args);
  if (typeof args[0] === 'string' && args[0].startsWith('API Network Error:')) return;

  const firstError = args.find((value): value is Error => value instanceof Error);
  reportClientError(
    'console',
    args.map(value => value instanceof Error ? `${value.name}: ${value.message}` : String(value)).join(' '),
    { stack: firstError?.stack }
  );
};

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
