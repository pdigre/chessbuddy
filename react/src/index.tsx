import '../../core/service/index.service';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerServiceWorker } from '../../core/service/browser.util';
import './main.css';
import App from './app';

const container = document.getElementById('root');

const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

registerServiceWorker();
