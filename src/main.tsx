import { StrictMode } from 'react';
import * as ReactDOM from 'react-dom/client';

import App from './app/app';
import { registerServiceWorker } from './offline';

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement,
);
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// the worker only exists in a build
if (import.meta.env.PROD) {
  void registerServiceWorker();
}
