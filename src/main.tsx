import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AuthProvider from './auth';
import { loadAppSettings, applyTheme } from './appSettings';
import './index.css';

applyTheme(loadAppSettings().theme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);