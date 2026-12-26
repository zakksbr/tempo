import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Secours from './vues/Secours.jsx';
import Acces from './vues/acces/Acces.jsx';
import './styles.css';

createRoot(document.getElementById('racine')).render(
  <StrictMode>
    <Secours><Acces /></Secours>
  </StrictMode>,
);
