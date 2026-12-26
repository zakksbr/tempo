# Tempo, connecteur Claude

Extension pour l'appli Claude sur ordinateur : elle permet de poser des questions à Claude sur ses matchs. C'est un serveur MCP local, en Node.js, sans dépendance.

## Outils

| Outil | Rôle |
| --- | --- |
| `saison` | Tous les matchs, le niveau sur chaque critère et les priorités |
| `match` | Tout sur un match |
| `theme` | Un thème sur toute la saison |
| `ajouter_notes` | Ajoute aux notes à chaud d'un match |
| `noter_critere` | Note un critère de la grille |
| `exercice` | Ajoute un exercice ou le marque acquis |
| `retenir` | Garde une conclusion, relue ensuite par Qwen et Claude |

## Ce que Claude peut faire

Il lit la saison et n'écrit que ce que l'arbitre a accepté dans la discussion. Il ne supprime rien, et ne touche ni aux scores, ni aux timelines, ni aux notes d'un observateur. Les matchs lus sont transmis à Claude, sans nom de joueur.

Le serveur se sert du même connecteur pour les débriefs, limité aux outils de lecture (`TEMPO_LECTURE_SEULE`).

## Organisation

- `index.js` : protocole MCP
- `outils.js` : les outils et leurs appels à l'API de Tempo
- `manifest.json` : description de l'extension
- `assembler.js` : crée l'extension à installer (`.mcpb`)

Le connecteur passe par Tailscale, avec un jeton d'accès gardé hors du dépôt.
