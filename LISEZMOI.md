# Bourre Hero

Jeu de rythme de chantier ferroviaire, 100 % navigateur. Un grand écran (ordinateur, télé, vidéoprojecteur) affiche la bourreuse 108-32 U ; chaque téléphone devient une manette. De 1 à 100 joueurs, répartis entre la file gauche et la file droite.

## Jouer en ligne

Ouvrir <https://calderis.github.io/bourre-hero/> sur le grand écran, puis scanner le QR code avec chaque téléphone.

## Jouer sans mise en ligne, sur le même Wi-Fi

1. Installer Node.js si besoin (nodejs.org), puis lancer dans ce dossier :

   ```bash
   node serveur.mjs
   ```

2. Ouvrir `http://localhost:8080` sur le grand écran.
3. Scanner le QR code avec chaque téléphone, donner un prénom, appuyer sur « Prendre son poste ».
4. Le chef de chantier saisit le nom de son entreprise (sur son téléphone, ou sur le grand écran) : il est peint sur les flancs du train.
5. Cliquer une fois sur le grand écran pour ouvrir le son, puis « Lancer le chantier » (depuis l'écran ou depuis le téléphone du chef de chantier, le premier arrivé).

Seul ? Un intérimaire automatique tient l'autre file. Sans téléphone, « Jouer au clavier » suffit, à une ou deux personnes.

Double-cliquer sur `index.html` ne fonctionne pas : les navigateurs refusent les modules JavaScript hors d'un serveur.

## Mettre en ligne

Déposer le dossier tel quel sur n'importe quel hébergement statique en **HTTPS** (GitHub Pages, Netlify, serveur interne…). Rien à compiler, pas de base de données. `serveur.mjs` devient inutile.

Le HTTPS est nécessaire pour la vraie secousse et la vraie inclinaison du téléphone : en `http://`, les navigateurs coupent les capteurs de mouvement. Sans capteur, on frotte l'écran du doigt, et cela compte comme une secousse ; dans les virages, deux leviers apparaissent sur les bords de l'écran.

## Le classement des entreprises

Chaque chantier ajoute à l'entreprise les mètres de voie parcourus, qu'il soit terminé, cassé ou abandonné en route. Le grand écran affiche les cinq premières et, au bilan, l'écart à combler pour doubler la suivante. Les niveaux longs et rapides rapportent davantage.

Le classement est enregistré dans le navigateur du grand écran : il survit aux rechargements, mais il n'est pas partagé entre plusieurs écrans, et effacer les données du site le remet à zéro.

## Les gestes

| Sur la voie | Geste | Effet |
| --- | --- | --- |
| TAPE | taper | frapper une traverse |
| MAINTIENS | appui long | compacter le ballast |
| GLISSE | glisser dans le sens de la flèche | réaligner les rails |
| SECOUE | secouer, ou frotter l'écran | débloquer un bourroir |
| TAPE ×2 | double tap | passage rapide |
| PENCHE | incliner le téléphone du côté du virage, d'une quinzaine de degrés | faire prendre la courbe à la machine |

La voie tourne parfois à gauche, parfois à droite. Le virage s'ajoute au reste : on garde le téléphone penché **tout en continuant** à taper, maintenir et glisser. Il est annoncé quatre temps avant, puis jugé mesure par mesure. Si l'équipe ne penche pas, la machine se soulève vers l'extérieur et perd des pièces.

Clavier, file gauche : S taper, Q et D glisser, Z secouer. File droite : flèche bas taper, gauche et droite glisser, haut secouer. Virages, pour les deux files : A pencher à gauche, E à droite. Échap arrête la partie.

## Comment ça tient le rythme

La musique sort du grand écran. Chaque téléphone cale son horloge sur celle de l'écran et juge ses propres gestes : la latence du Wi-Fi ne fausse donc pas les scores. Si vos frappes tombent régulièrement en avance ou en retard (enceinte Bluetooth, télé lente), le téléphone se recale tout seul au bout de quelques notes.

## Réseau et vie privée

Les téléphones parlent directement à l'écran (WebRTC). Pour se trouver au départ, ils passent par le serveur public gratuit de PeerJS (`0.peerjs.com`), un service tiers : il faut donc un accès internet, même en local. Ce serveur voit le code de la salle et les adresses IP, pas les prénoms ni le jeu. Un serveur de Google (`stun.l.google.com`) indique aussi à chaque appareil son adresse publique. Si la liaison directe est impossible, les relais de PeerJS transmettent les échanges, chiffrés de bout en bout. Certains réseaux d'entreprise bloquent WebRTC ; un partage de connexion règle alors le problème.

## Réglages

`js/config.js` : adresse publique à mettre dans le QR code et nombre maximal de joueurs.
`js/partition.js` : niveaux, tempos, notes, virages, difficulté (`casse` et `soin`, en points de machine par note).

## Composants

three.js 0.188, PeerJS 1.5.5 et qrcode-generator 2.0.4 (licence MIT). Polices Big Shoulders Stencil, Barlow et Barlow Condensed (SIL Open Font License) ; textes complets dans `LICENCES-TIERS.md`. Musiques et bruitages synthétisés par le jeu.
