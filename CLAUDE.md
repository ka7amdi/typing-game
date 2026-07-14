# CLAUDE.md

Ce fichier guide Claude Code (claude.ai/code) lorsqu'il travaille sur le code de ce dépôt.

## De quoi s'agit-il

طوفان الكلمات (« Tempête de mots ») — un jeu de dactylographie dans le navigateur qui apprend à
taper l'arabe sur un clavier physique QWERTY. Des météores porteurs de mots arabes tombent vers un
observatoire ; le joueur tape chaque mot pour le détruire. HTML/CSS/JS vanilla (modules ES), rendu
Canvas 2D, aucune dépendance, aucun build, aucun framework de test, pas de `package.json`. Tout
l'état persiste dans `localStorage`.

## Lancer le projet

```sh
python3 -m http.server 8080
# ouvrir http://localhost:8080
```

Un serveur est nécessaire car l'application charge des modules ES (`<script type="module">` échoue
en `file://`). Il n'y a ni lint, ni build, ni commande de test — vérifiez les changements en
chargeant la page et en jouant. `.claude/launch.json` définit ce même serveur pour l'outil
d'aperçu navigateur de Claude Code.

## Architecture

### La conversion de disposition clavier (le mécanisme central)

Le joueur n'a jamais besoin de basculer son OS vers une disposition arabe. `js/layout.js` code en
dur deux correspondances touche-physique → lettre-arabe (`LAYOUTS.mac` et `LAYOUTS.win`, indexées
par `event.code`, ex. `KeyH` → `ا`), chacune avec une table `base` et une table `shift` (formes de
hamza, indexées par ⇧+code). Une disposition `active` mutable au niveau du module est lue/écrite via
l'objet accesseur `layout` et `setLayout(id)` — tous les autres modules importent le binding `layout`
vivant, pas une copie figée, donc changer de disposition à l'exécution (bouton du menu, ou
auto-détection via `navigator.keyboard.getLayoutMap()` dans `detectLayoutId()`) modifie
immédiatement ce que voit chaque consommateur.

`js/input.js` (`attachInput`) résout chaque `keydown` en jeton arabe de deux façons : si `event.key`
est déjà un caractère arabe (l'OS est en disposition arabe), on l'utilise tel quel ; sinon on
traduit `event.code` via la disposition active. Un « jeton » peut faire plusieurs caractères — la
touche `B` de la disposition Arabe 101 produit la ligature `لا` en une seule frappe — donc la
logique de correspondance de mots en aval doit comparer par jeton, pas par caractère unique (voir
`Game.handleToken` dans `js/game.js`).

`js/keyboard.js` dessine le clavier visuel à partir des mêmes données `layout.base`/`layout.reverse`,
si bien que le clavier visuel, l'analyseur de saisie et les banques de mots des niveaux restent
toujours cohérents entre eux — ne jamais coder une correspondance de touche en dur ailleurs que
dans `layout.js`.

### Génération des niveaux à partir d'un pool de mots unique

`js/words.js` contient un seul `WORD_POOL` à plat (pas de listes par niveau) plus `LEVEL_DEFS` qui
décrit quelle *rangée* du clavier chacun des 4 niveaux introduit (`middle`, `top`, `bottom`,
`shifted`). `levelsFor(layoutId)` parcourt les niveaux dans l'ordre, en accumulant un ensemble de
lettres `allowed` à partir de `LAYOUTS[layoutId].rows`, et assigne chaque mot du pool au premier
niveau où toutes ses lettres sont déjà autorisées (chaque mot n'est utilisé qu'une seule fois, au
niveau le plus précoce qui convient). Comme `rows` diffère entre les dispositions mac et win (par
exemple `ط` est sur la rangée du milieu en `win` mais sur la rangée du bas en `mac`), **le même pool
de mots produit un contenu de niveau différent selon la disposition active** — c'est voulu, pas un
bug. Lors de la modification des listes de mots ou des définitions de rangées, toujours vérifier que
`levelsFor('mac')` et `levelsFor('win')` produisent chacun un nombre de mots raisonnable par niveau.

### Séparation boucle de jeu / rendu

`Game` (`js/game.js`) possède une unique boucle `requestAnimationFrame` qui pilote à la fois une
couche Canvas 2D (champ d'étoiles, rochers météores, canon-astrolabe en rotation, effets de
particules/lasers venant de `js/effects.js`) et une couche DOM parallèle (`#word-layer`, un élément
`.meteor-word` par météore qui tombe), positionnée à chaque frame via `transform: translate(...)`
pour correspondre au `(x, y)` du météore sur le canvas. Cette couche DOM existe parce que le
façonnage des ligatures/formes arabes doit passer par le moteur de texte du navigateur — l'effet de
remplissage de progression (`.w-fill` découpé par-dessus `.w-base`) repose sur le rendu RTL natif du
navigateur et serait perdu si les mots étaient dessinés sur canvas. Lors de la modification du
rendu des météores, le canvas dessine le rocher/la traînée et le DOM affiche le mot ; garder leurs
positions synchronisées dans `Game.render()`.

Le flux de saisie : `attachInput` → `Game.handleToken(token, code)` → verrouille le météore
correspondant le plus bas (`this.locked`), avance `meteor.idx` de `token.length`, met à jour
score/combo/streak, et transmet l'état à `Keyboard.setNext()` / `Keyboard.flash()` ainsi qu'aux
références DOM `hud` passées à la construction. `Game` reçoit `hud` et `keyboard` comme dépendances
du constructeur depuis `js/main.js`, plutôt que d'interroger le DOM lui-même.

### Écrans et état

`js/main.js` est le seul endroit qui touche l'état de la page de haut niveau : trois sections
`.screen` (menu/jeu/fin) basculées via `show(name)`, un singleton `storage` (`js/storage.js`,
enveloppe une seule clé `localStorage` — réglages, niveaux débloqués, meilleurs scores, historique
des scores), et `sound` (`js/audio.js`, effets sonores synthétisés en WebAudio, aucun fichier
audio). Les instances de `Game` sont créées à neuf à chaque partie (`startGame`) et jamais
réutilisées ; `window.__game` est exposé uniquement pour le débogage manuel/console.

### Responsabilités par fichier

| Fichier | Responsabilité |
|---|---|
| `js/layout.js` | Correspondances touche-physique ↔ lettre-arabe pour les deux dispositions ; source unique de vérité pour le mapping de touches |
| `js/input.js` | `keydown` → jeton arabe, via `layout.js` |
| `js/words.js` | `WORD_POOL` + dérivation des niveaux via `levelsFor(layoutId)` |
| `js/keyboard.js` | DOM du clavier visuel, surbrillance de la prochaine touche |
| `js/game.js` | Boucle de jeu, apparition/physique des météores, score, rendu canvas |
| `js/effects.js` | Champ d'étoiles, particules, rayons laser, tremblement d'écran |
| `js/audio.js` | Effets sonores synthétisés en WebAudio |
| `js/storage.js` | Lecture/écriture `localStorage` (réglages, records, historique) |
| `js/main.js` | Bascule d'écrans, câblage du DOM, rendu du menu et de l'écran de fin |

## Conventions de conception

- Les textes d'interface sont en français ; le contenu de jeu (mots, lettres) est en arabe. Garder
  cette répartition lors de l'ajout de texte.
- Une seule famille de police (Tajawal, chargée depuis Google Fonts dans `index.html`) porte les
  deux écritures ; différencier la hiérarchie par la graisse, pas en mélangeant les familles.
- Les variables CSS personnalisées dans `css/style.css` (`:root`) définissent la palette (`--brass`,
  `--teal`, `--night`, etc.) et une petite échelle de z-index (`--z-word`, `--z-hud`,
  `--z-overlay`) — les utiliser plutôt que de coder en dur de nouvelles couleurs ou des valeurs de
  z-index arbitraires.
- Respecter `prefers-reduced-motion` pour toute nouvelle animation (voir la règle globale existante
  et les règles par composant dans `css/style.css`).
