// Timeline et données d'un match à partir du compte rendu envoyé par la montre.
// Format du compte rendu (montre, Rapport.mc) :
//   { v, matchId, debut, equipes, couleurs, categorie, competition, role, duree, cartonBlanc,
//     periodes: [{ type, depart, duree, debut, fin, arrets, ta }],
//     journal:  [{ type, eq, num, min, ts, ... }],
//     tab:      { premier, tirs: [{ eq, ok }] } | null,
//     sprints:  [{ debut, duree, dist, vmax }],
//     distance, fcMoyenne, fcMax,     (facultatifs : activité de la montre, périodes de jeu)
//     stade, notes,                   (facultatifs : match créé sur la montre ou importé)
//     issue }
//     reconstitue,                    (facultatif : match saisi après coup, sans la montre)
// Match reconstitué : `arrets` vaut null, `finConnue: false` si la fin d'une période n'est pas connue,
// un numéro ou un motif peut manquer, `sprints` et les buts aussi.
import { CRITERES, DOMAINES, MOTIFS, NIVEAUX, RESSENTIS, THEMES } from './regles.js';

const PERIODES = ['1re mi-temps', '2e mi-temps', '1re prolongation', '2e prolongation'];

// Secondes -> "1:52".
export function duree(secondes) {
  const s = Math.max(0, Math.round(secondes ?? 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Minute de fin d'une période, au format de la feuille de match ("45+2").
export function minuteFin(p) {
  const chrono = p.depart * 60 + (p.fin - p.debut);
  const finReg = (p.depart + p.duree) * 60;
  if (chrono >= finReg) {
    return `${p.depart + p.duree}+${Math.floor((chrono - finReg) / 60) + 1}`;
  }
  return String(Math.floor(chrono / 60) + 1);
}

// Lignes de la timeline, dans l'ordre du match :
//   { id?, min, type, couleur?, motif?, eq?, num?, entrant?, precision?, score?, texte }
// `texte` résume la ligne avec le nom de l'équipe (export) ; le dashboard se sert des autres champs.
// `scoreFinal` : si des buts manquent dans la timeline, le score n'est pas suivi but par but.
export function construireTimeline(cr, scoreFinal = score(cr)) {
  const elements = [
    ...(cr.journal ?? []).map((e) => ({ ts: e.ts ?? 0, e })),
    ...(cr.periodes ?? []).filter((p) => p.fin != null).map((p) => ({ ts: p.fin, periode: p })),
  ];
  // à horodatage égal, l'événement avant la fin de période
  elements.sort((a, b) => a.ts - b.ts || (a.periode ? 1 : 0) - (b.periode ? 1 : 0));

  const suivi = scoreFinal.join() === score(cr).join() ? [0, 0] : null;
  return elements.map((x) => (x.periode ? lignePeriode(x.periode, suivi) : ligneEvenement(x.e, cr.equipes ?? ['DOMICILE', 'EXTÉRIEUR'], suivi)))
    .filter(Boolean);
}

function lignePeriode(p, suivi) {
  const precision = [
    p.arrets != null ? `arrêts ${duree(p.arrets)}` : null,
    p.ta != null ? `temps additionnel +${p.ta}` : null,
  ].filter(Boolean);
  const nom = PERIODES[p.type] ?? 'Période';
  return {
    min: p.finConnue === false ? '' : minuteFin(p), type: 'fin', nom,
    precision: precision.join(', '), score: suivi?.join('-'), texte: [nom, ...precision].join(' · '),
  };
}

function ligneEvenement(e, equipes, suivi) {
  const nom = equipes[e.eq] ?? '';
  const min = e.min == null ? '' : e.min === 'TAB' ? 'TAB' : `${e.min}'`;
  const base = { id: e.id, min, type: e.type, eq: e.eq, num: e.num ?? null };
  const joueur = [e.num, nom].filter((x) => x != null && x !== '').join(' ');
  const avec = (precision, reste = {}) => ({ ...base, ...reste, precision, texte: [joueur, precision].filter(Boolean).join(' · ') });
  switch (e.type) {
    case 'but': {
      if (!suivi) return avec('');
      suivi[e.eq] += 1;
      return avec(suivi.join('-'), { score: suivi.join('-') });
    }
    case 'carton':
      if (e.c === 'B') return avec('exclusion 10 min', { couleur: 'B' });
      return { ...avec(MOTIFS[e.motif] ?? e.motif ?? '', { couleur: e.c, motif: e.motif ?? null }), texte: `${joueur}${e.motif ? ` · ${e.motif} ${MOTIFS[e.motif] ?? ''}`.trimEnd() : ''}` };
    case 'remplacement':
      return { ...base, entrant: e.entrant ?? null, texte: `${e.num ?? '?'} > ${e.entrant ?? '?'} ${nom}` };
    case 'blessure':
      return avec(e.duree == null ? 'blessure' : `blessure ${duree(e.duree)}`);
    case 'tab': {
      // séance arrêtée depuis le menu de la montre : il peut ne pas y avoir de vainqueur
      const issue = e.s0 === e.s1 ? 'sans vainqueur' : equipes[e.s0 > e.s1 ? 0 : 1];
      return { min: 'TAB', type: 'tab', texte: `Tirs au but ${e.s0}-${e.s1} · ${issue}` };
    }
    default:
      return null;
  }
}

// Score final (buts du journal).
export function score(cr) {
  const s = [0, 0];
  for (const e of cr.journal ?? []) {
    if (e.type === 'but' && (e.eq === 0 || e.eq === 1)) s[e.eq] += 1;
  }
  return s;
}

// Données chiffrées : arrêts et temps additionnel par période, sprints, tirs au but.
export function donnees(cr) {
  const { sprints } = cr; // absent d'un match reconstitué
  const tab = cr.tab && cr.tab.premier != null
    ? [0, 1].map((eq) => cr.tab.tirs.filter((t) => t.eq === eq && t.ok).length)
    : null;
  return {
    periodes: (cr.periodes ?? []).map((p) => ({
      libelle: PERIODES[p.type] ?? 'Période',
      arrets: p.arrets == null ? null : duree(p.arrets),
      ta: p.ta ?? null,
    })),
    sprints: sprints ? sprints.length : null,
    vitesseMax: sprints?.length ? Math.max(...sprints.map((s) => s.vmax ?? 0)) : cr.vitesseMax ?? null,
    distanceSprints: sprints?.length ? sprints.reduce((t, s) => t + (s.dist ?? 0), 0) : null,
    tirsAuBut: tab,
    distance: typeof cr.distance === 'number' ? Math.round(cr.distance) : null,
    fcMoyenne: typeof cr.fcMoyenne === 'number' ? Math.round(cr.fcMoyenne) : null,
    fcMax: typeof cr.fcMax === 'number' ? Math.round(cr.fcMax) : null,
    cartons: (cr.journal ?? []).filter((e) => e.type === 'carton').length,
    remplacements: (cr.journal ?? []).filter((e) => e.type === 'remplacement').length,
  };
}

// "Entente des Lilas (LIL)", ou l'abréviation seule sans nom complet.
function nomComplet(nom, abreviation) {
  return nom ? `${nom} (${abreviation})` : abreviation;
}

function debriefEnMarkdown(debriefs) {
  if (debriefs.length === 0) return [];
  const out = ['## Débrief', ''];
  for (const { cle, nom } of THEMES) {
    const d = debriefs.find((x) => x.theme === cle);
    if (!d) continue;
    out.push(`### ${nom}`, '');
    if (d.constat) out.push(d.constat, '');
    if (d.a_travailler) out.push(`À travailler : ${d.a_travailler}`, '');
  }
  return out;
}

const AUTEURS = { observateur: 'observateur', propose: 'à confirmer' };

function grilleEnMarkdown(notes) {
  if (notes.length === 0) return [];
  const out = ['## Grille JAD', ''];
  for (const domaine of DOMAINES) {
    const siennes = CRITERES.filter((c) => c.domaine === domaine.cle)
      .map((c) => ({ c, n: notes.find((x) => x.critere === c.cle) })).filter(({ n }) => n);
    if (siennes.length === 0) continue;
    out.push(`### ${domaine.nom}`, '');
    for (const { c, n } of siennes) {
      out.push(`- ${c.nom} : ${NIVEAUX[n.niveau - 1].code}${AUTEURS[n.auteur] ? ` (${AUTEURS[n.auteur]})` : ''}${n.raison ? `. ${n.raison}` : ''}`);
    }
    out.push('');
  }
  return out;
}

// Export Markdown d'un match terminé (aide FMI, lecture par un LLM).
export function enMarkdown(match, cr, lignes, s, { debriefs = [], notes = [] } = {}) {
  const d = donnees(cr);
  const out = [];
  out.push(`# ${nomComplet(match.nom_dom, match.equipe_dom)} ${s[0]}-${s[1]} ${nomComplet(match.nom_ext, match.equipe_ext)}`);
  out.push('');
  out.push(`- Date : ${match.date.replace('T', ' ')}`);
  if (match.epreuve) out.push(`- Compétition : ${match.epreuve}`);
  if (match.stade) out.push(`- Stade : ${match.stade}`);
  if (d.tirsAuBut) out.push(`- Tirs au but : ${d.tirsAuBut[0]}-${d.tirsAuBut[1]}`);
  for (const p of d.periodes) {
    const details = [p.arrets != null ? `arrêts ${p.arrets}` : null, p.ta != null ? `temps additionnel +${p.ta}` : null].filter(Boolean);
    out.push(`- ${p.libelle}${details.length ? ` : ${details.join(', ')}` : ''}`);
  }
  if (d.sprints != null) out.push(`- Sprints au-dessus de 18 km/h : ${d.sprints}`);
  if (d.distance != null) out.push(`- Distance de l'arbitre : ${(d.distance / 1000).toFixed(2)} km`);
  if (d.fcMoyenne != null) out.push(`- Fréquence cardiaque : moyenne ${d.fcMoyenne}, max ${d.fcMax ?? '?'}`);
  if (match.ressenti != null) out.push(`- Ressenti : ${RESSENTIS[match.ressenti - 1]}`);
  out.push('');
  out.push('## Timeline');
  out.push('');
  for (const l of lignes) {
    out.push(`- ${[l.min, l.type.toUpperCase()].filter(Boolean).join(' ')} ${l.couleur ? `(${l.couleur}) ` : ''}${l.texte}`);
  }
  out.push('');
  if (match.bilan) out.push("## Notes d'après-match", '', match.bilan, '');
  out.push(...debriefEnMarkdown(debriefs), ...grilleEnMarkdown(notes));
  return out.join('\n');
}
