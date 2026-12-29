# Jdkg – vitrine 3D bijoux et montres

Site en une page : vos montres (deux modèles, cinq cadrans) qui s'ouvrent au scroll, une bague dont on change la pierre, un collier de perles.
Toutes les pièces sont modélisées en code, sans fichier 3D ni image à télécharger.

## Lancer le projet

Node 22.12 ou plus récent.

```bash
npm install
npm run dev       # développement, http://localhost:5173
npm run build     # vérifie les types puis génère dist/
npm run preview   # sert dist/, http://localhost:4173
```

`dist/` est un site statique, à déposer sur n'importe quel hébergeur.

## Où modifier quoi

| Quoi | Où |
| --- | --- |
| Couleurs, montres, métaux, pierres, vitesses, caméra, qualité, lien boutique | `src/config.ts` |
| Textes | `src/ui/Sections.tsx` |
| Mise en page, durée des scènes (hauteur des sections) | `src/styles.css` |
| Caméra au scroll | `src/scene/CameraRig.tsx` |
| Éclairage et reflets | `src/scene/Lighting.tsx` |
| Bague, collier | `src/scene/pieces/` |
| Montres : lunette, cadran, bracelet, mouvement | `src/scene/pieces/watch/` |
| Liste des montres et couleurs de cadran | `WATCHES` dans `src/config.ts` |
| Ordre et amplitude de l'ouverture de la montre | `LAYERS` dans `src/scene/pieces/Watch.tsx` |

## Niveaux de rendu

Choisis automatiquement (`src/lib/device.ts`), ou forcés dans l'URL pour tester :

| URL | Quand | Rendu |
| --- | --- | --- |
| `?mode=high` | ordinateur | ombres, réfraction dans les pierres, 220 particules |
| `?mode=low` | mobile, 4 cœurs ou moins | sans ombres ni réfraction, 50 particules, géométrie allégée |
| `?mode=fallback` | WebGL absent ou perdu | illustrations SVG, three.js n'est pas téléchargé |

Si le visiteur a demandé moins d'animations dans son système, les mouvements automatiques sont coupés.
