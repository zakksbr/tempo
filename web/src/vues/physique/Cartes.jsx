// Heatmap, courses rapides et cartons sur le terrain.
import { useEffect, useRef } from 'react';
import { dessinerHeatmap } from '../../heatmap.js';
import { PALETTE_TEXTE } from '../../regles.js';
import { surTerrain } from '../../terrain.js';
import Terrain from './Terrain.jsx';

const dansPeriode = (periode) => (p) => periode == null || p === periode;

export function Heatmap({ analyse, terrain, periode }) {
  const canvas = useRef(null);
  useEffect(() => {
    const garder = dansPeriode(periode);
    dessinerHeatmap(canvas.current, analyse.positions.filter(([, , , p]) => garder(p)), terrain);
  }, [analyse, terrain, periode]);
  return <Terrain terrain={terrain} fond={<canvas ref={canvas} />} description="Heatmap de mes positions" />;
}

const NIVEAUX = [[21, '#FF5A4F'], [18, '#FF9F2E'], [0, '#F2D64C']];
const couleurVitesse = (kmh) => NIVEAUX.find(([seuil]) => kmh >= seuil)[1];

// Pointe de flèche au bout d'une course, orientée par le dernier segment.
function pointe([x0, y0], [x, y], taille) {
  const a = Math.atan2(y - y0, x - x0);
  const cote = (ecart) => `${x - taille * Math.cos(a + ecart)} ${y - taille * Math.sin(a + ecart)}`;
  return `M${cote(0.5)}L${x} ${y}L${cote(-0.5)}`;
}

export function Courses({ analyse, terrain, periode }) {
  const garder = dansPeriode(periode);
  const courses = analyse.courses.filter((c) => garder(c.periode));
  const trait = terrain.longueur / 115;
  return (
    <Terrain terrain={terrain} description={`${courses.length} courses rapides`}>
      {courses.map((c, i) => {
        const points = c.trace.map(([x, y]) => surTerrain(terrain, x, y));
        return (
          <g key={i} fill="none" stroke={couleurVitesse(c.vitesse)} strokeWidth={trait} strokeLinecap="round" strokeLinejoin="round">
            <title>{`${c.minute}', ${String(c.vitesse).replace('.', ',')} km/h`}</title>
            <path d={`M${points.map((p) => p.join(' ')).join('L')}`} />
            <path d={pointe(points.at(-2), points.at(-1), trait * 2.8)} />
          </g>
        );
      })}
    </Terrain>
  );
}

const CARTONS = { J: '#F2C94C', R: '#EB5757', B: '#FFFFFF' };

export function Evenements({ analyse, terrain, m }) {
  const equipes = [PALETTE_TEXTE[m.couleur_dom], PALETTE_TEXTE[m.couleur_ext]];
  const unite = terrain.longueur / 105;
  return (
    <Terrain terrain={terrain} description="Ma position sur les buts et les cartons">
      {analyse.evenements.map((e, i) => {
        const [x, y] = surTerrain(terrain, ...e.place);
        return (
          <g key={i} transform={`translate(${x} ${y}) scale(${unite})`}>
            {e.type === 'carton'
              ? <rect x="-1.5" y="-2.1" width="3" height="4.2" rx=".4" fill={CARTONS[e.couleur]} />
              : <circle r="1.8" fill={equipes[e.eq]} stroke="#fff" strokeWidth=".5" />}
            <text x="2.8" y="1.4" fontSize="4.2" fontWeight="600" fill="#fff">{e.minute}'</text>
          </g>
        );
      })}
    </Terrain>
  );
}
