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
// `arrets` peut valoir null (match reconstitué sans compteur d'arrêts).
import { EVALUATIONS, MOTIFS, RESSENTIS, THEMES } from './regles.js';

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

// Lignes de la timeline, dans l'ordre du match.
// Chaque ligne : { min, type, couleur?, eq?, texte, detail? }.
// `texte` avec le nom de l'équipe (export), `detail` sans (frise du dashboard, équipe donnée par le côté).
export function construireTimeline(cr) {
  const equipes = cr.equipes ?? ['DOMICILE', 'EXTÉRIEUR'];
  const elements = [];
  for (const e of cr.journal ?? []) {
    elements.push({ ts: e.ts ?? 0, e });
  }
  for (const p of cr.periodes ?? []) {
    if (p.fin != null) {
      elements.push({ ts: p.fin, periode: p });
    }
  }
  // à horodatage égal, l'événement avant la fin de période
  elements.sort((a, b) => a.ts - b.ts || (a.periode ? 1 : 0) - (b.periode ? 1 : 0));

  const score = [0, 0];
  const lignes = [];
  for (const x of elements) {
    if (x.periode) {
      const p = x.periode;
      let texte = PERIODES[p.type] ?? 'Période';
      if (p.arrets != null) texte += ` · arrêts ${duree(p.arrets)}`;
      if (p.ta != null) texte += ` · temps additionnel +${p.ta}`;
      lignes.push({ min: minuteFin(p), type: 'fin', texte });
      continue;
    }
    const e = x.e;
    const nom = equipes[e.eq] ?? '';
    const min = e.min === 'TAB' ? 'TAB' : `${e.min}'`;
    if (e.type === 'but') {
      score[e.eq] += 1;
      lignes.push({ min, type: 'but', eq: e.eq, texte: `${e.num} ${nom} · ${score[0]}-${score[1]}`, detail: `${e.num} · ${score[0]}-${score[1]}` });
    } else if (e.type === 'carton') {
      const texte = e.c === 'B'
        ? `${e.num} ${nom} · exclusion 10 min`
        : `${e.num} ${nom} · ${e.motif} ${MOTIFS[e.motif] ?? ''}`.trim();
      const detail = e.c === 'B' ? `${e.num} · exclusion 10 min` : `${e.num} · ${MOTIFS[e.motif] ?? e.motif}`;
      lignes.push({ min, type: 'carton', couleur: e.c, eq: e.eq, texte, detail });
    } else if (e.type === 'remplacement') {
      lignes.push({ min, type: 'remplacement', eq: e.eq, texte: `${e.num} > ${e.entrant} ${nom}`, detail: `${e.num} > ${e.entrant}` });
    } else if (e.type === 'blessure') {
      lignes.push({ min, type: 'blessure', eq: e.eq, texte: `${e.num} ${nom} · blessure ${duree(e.duree)}`, detail: `${e.num} · blessure ${duree(e.duree)}` });
    } else if (e.type === 'tab') {
      const gagnant = e.s0 > e.s1 ? equipes[0] : equipes[1];
      lignes.push({ min: 'TAB', type: 'tab', texte: `Tirs au but ${e.s0}-${e.s1} · ${gagnant}` });
    }
  }
  return lignes;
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
  const sprints = cr.sprints ?? [];
  const tab = cr.tab && cr.tab.premier != null
    ? [0, 1].map((eq) => cr.tab.tirs.filter((t) => t.eq === eq && t.ok).length)
    : null;
  return {
    periodes: (cr.periodes ?? []).map((p) => ({
      libelle: PERIODES[p.type] ?? 'Période',
      arrets: p.arrets == null ? null : duree(p.arrets),
      ta: p.ta ?? null,
    })),
    sprints: sprints.length,
    vitesseMax: sprints.reduce((m, s) => Math.max(m, s.vmax ?? 0), 0),
    distanceSprints: sprints.reduce((t, s) => t + (s.dist ?? 0), 0),
    tirsAuBut: tab,
    distance: typeof cr.distance === 'number' ? Math.round(cr.distance) : null,
    fcMoyenne: typeof cr.fcMoyenne === 'number' ? Math.round(cr.fcMoyenne) : null,
    fcMax: typeof cr.fcMax === 'number' ? Math.round(cr.fcMax) : null,
    cartons: (cr.journal ?? []).filter((e) => e.type === 'carton').length,
    remplacements: (cr.journal ?? []).filter((e) => e.type === 'remplacement').length,
  };
}

// "Pays Aurossais (AUR)", ou l'abréviation seule sans nom complet.
function nomComplet(nom, abreviation) {
  return nom ? `${nom} (${abreviation})` : abreviation;
}

function debriefEnMarkdown(debriefs) {
  if (debriefs.length === 0) return [];
  const out = ['## Débrief', ''];
  for (const { cle, nom } of THEMES) {
    const d = debriefs.find((x) => x.theme === cle);
    if (!d) continue;
    out.push(`### ${nom}${d.evaluation ? ` : ${EVALUATIONS[d.evaluation - 1].toLowerCase()}` : ''}`, '');
    if (d.constat) out.push(d.constat, '');
    if (d.a_travailler) out.push(`À travailler : ${d.a_travailler}`, '');
  }
  return out;
}

// Export Markdown d'un match terminé (aide FMI, lecture par un LLM).
export function enMarkdown(match, cr, lignes, debriefs = []) {
  const s = score(cr);
  const d = donnees(cr);
  const out = [];
  out.push(`# ${nomComplet(match.nom_dom, match.equipe_dom)} ${s[0]}-${s[1]} ${nomComplet(match.nom_ext, match.equipe_ext)}`);
  out.push('');
  out.push(`- Date : ${match.date.replace('T', ' ')}`);
  if (match.stade) out.push(`- Stade : ${match.stade}`);
  if (d.tirsAuBut) out.push(`- Tirs au but : ${d.tirsAuBut[0]}-${d.tirsAuBut[1]}`);
  for (const p of d.periodes) {
    const details = [p.arrets != null ? `arrêts ${p.arrets}` : null, p.ta != null ? `temps additionnel +${p.ta}` : null].filter(Boolean);
    out.push(`- ${p.libelle}${details.length ? ` : ${details.join(', ')}` : ''}`);
  }
  out.push(`- Sprints au-dessus de 18 km/h : ${d.sprints}`);
  if (d.distance != null) out.push(`- Distance de l'arbitre : ${(d.distance / 1000).toFixed(2)} km`);
  if (d.fcMoyenne != null) out.push(`- Fréquence cardiaque : moyenne ${d.fcMoyenne}, max ${d.fcMax ?? '?'}`);
  if (match.ressenti != null) out.push(`- Ressenti : ${RESSENTIS[match.ressenti - 1]}`);
  out.push('');
  out.push('## Timeline');
  out.push('');
  for (const l of lignes) {
    out.push(`- ${l.min} ${l.type.toUpperCase()} ${l.couleur ? `(${l.couleur}) ` : ''}${l.texte}`);
  }
  out.push('');
  if (match.bilan) out.push("## Notes d'après-match", '', match.bilan, '');
  out.push(...debriefEnMarkdown(debriefs));
  return out.join('\n');
}
