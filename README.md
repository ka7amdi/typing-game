# طوفان الكلمات — Tempête de mots

Jeu de dactylographie **arabe sur clavier QWERTY** : des météores porteurs de mots
s'abattent sur un observatoire ; tapez les mots pour les pulvériser avant l'impact.

Aucune dépendance, aucun build — HTML/CSS/JS vanilla + Canvas. Police
**Tajawal** (Google Fonts) pour l'arabe et le français, chargée via `<link>`
dans [index.html](index.html) — nécessite une connexion internet au premier
chargement.

## Lancer

```sh
python3 -m http.server 8080
# puis ouvrir http://localhost:8080
```

(Un serveur est nécessaire car le jeu utilise des modules ES.)

## Comment ça marche

- **Pas besoin de changer la langue du système** : le jeu convertit vos touches
  QWERTY en lettres arabes. Si votre OS est déjà en arabe, ça marche aussi.
- Deux dispositions, sélectionnables dans le menu (auto-détectées quand l'OS est
  en arabe, via l'API clavier de Chromium) :
  - **Arabe macOS** (par défaut) : celle du visualiseur de clavier Apple —
    `ط` sur X, `د` sur V, `ة` sur ], hamzas avec Maj (`أ` = ⇧B, `إ` = ⇧N,
    `ء` = ⇧V, `ؤ` = ⇧M, `ئ` = ⇧D, `آ` = ⇧H).
  - **Arabe 101 (PC)** : le standard Windows (« Arabe - PC » sur Mac) —
    `ط` sur ', `لا` sur B, `أ` = ⇧H, `إ` = ⇧Y, `آ` = ⇧N.
- Le **clavier visuel** en bas montre chaque lettre arabe sur sa touche physique et
  fait pulser la prochaine touche à presser. Masquable pour le mode expert.
- La ligature `لا` s'écrit `ل` puis `ا` (ou d'un coup avec la touche B en Arabe 101).

## Progression

Les 4 niveaux suivent les rangées du clavier (milieu → haut → bas → hamza et
phrases) ; les banques de mots sont recalculées selon la disposition active, un
mot apparaissant au premier niveau où toutes ses lettres sont introduites.

350 points dans un niveau débloquent le suivant. Combo ×2 à ×4 pour les mots
enchaînés sans erreur. Fin de partie : MPM, précision, touches faibles et
graphe de progression (tout est sauvegardé en localStorage).

## Structure

```
index.html      écrans (menu, jeu, fin de partie)
css/style.css   thème « observatoire » (nuit indigo, laiton, turquoise)
js/layout.js    dispositions Arabe macOS / Arabe 101 : event.code → lettre arabe
js/input.js     saisie (OS arabe ou conversion QWERTY)
js/words.js     banque de mots + niveaux recalculés par disposition
js/keyboard.js  clavier visuel + surbrillance
js/game.js      boucle de jeu, météores, score, canon-astrolabe
js/effects.js   étoiles, particules, lasers, tremblement
js/audio.js     sons synthétisés WebAudio
js/storage.js   records et progression (localStorage)
js/main.js      point d'entrée, écrans
```
