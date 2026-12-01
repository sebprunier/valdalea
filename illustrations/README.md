# Illustrations

Les originaux des images du jeu. Ils ne sont pas publiés tels quels : le jeu n'en embarque que des versions réduites, dans `src/assets`.

- `planche-personnages.png` : la planche de référence, avec tous les personnages, qui a fixé le style des portraits.
- `portraits/` : un portrait par personnage, en 1254 × 1254 pixels. Ceux qu'on retrouve dans l'alerte et la crise en ont un second, inquiet (`<personnage>-inquiet.png`) : la même image, au visage près.

## Origine

Ces images ont été générées par intelligence artificielle, avec ChatGPT (OpenAI), modèle GPT-6.2 en effort moyen, en novembre 2026 : d'abord la planche, puis chaque portrait, dans la même conversation et dans le même style. Les prompts utilisés sont dans l'issue [#14](https://github.com/sebprunier/valdalea/issues/14). Les portraits inquiets ont été générés de la même façon, avec le même modèle, en décembre 2026, chacun à partir du portrait d'origine, en ne changeant que l'expression : leurs prompts sont dans l'issue [#16](https://github.com/sebprunier/valdalea/issues/16). Les personnages sont fictifs.

## Refaire les portraits du jeu

```sh
npm run portraits
```

La commande recadre chaque original sur le visage et les épaules, et écrit un WebP de 192 pixels de côté dans `src/assets/portraits/`. Le carré gardé pour chaque personnage est réglé dans `scripts/portraits.mjs`. Elle demande `cwebp`, de libwebp (`brew install webp`).

Pour un nouveau personnage : déposer son portrait dans `portraits/`, ajouter son recadrage au script, puis le déclarer dans `src/content/personnages.ts`.

Pour un portrait inquiet : le déposer sous `portraits/<personnage>-inquiet.png`, avec le même cadrage que l'original (il reprend son recadrage), ajouter le personnage à la liste `WORRIED` du script, puis déclarer l'image dans `src/content/personnages.ts`.

## Licence

Comme les autres contenus du jeu : [CC BY-SA 4.0](../LICENSE-CONTENUS.md).
