import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Acces from './vues/acces/Acces.jsx';
import './styles.css';

createRoot(document.getElementById('racine')).render(
  <StrictMode>
    <Acces />
  </StrictMode>,
);
