# Ballast Hero

Jeu de rythme de chantier ferroviaire, 100 % navigateur. Un grand écran (ordinateur, télé, vidéoprojecteur) affiche la bourreuse 108-32 U ; chaque téléphone devient une manette. De 1 à 100 joueurs, répartis entre la file gauche et la file droite.

## Jouer en ligne

Ouvrir <https://calderis.github.io/bourre-hero/> sur le grand écran, puis scanner le QR code avec chaque téléphone.

## Jouer sans mise en ligne, sur le même Wi-Fi

1. Installer Node.js si besoin (nodejs.org), puis lancer dans ce dossier :

   ```bash
   node serveur.mjs
   ```

2. Ouvrir `http://localhost:8080` sur le grand écran.
3. Sur l’écran d’accueil, appuyer sur « Créer une entreprise », puis lui donner un nom, sur le grand écran ou sur le téléphone du chef de chantier. Il s’affiche sur le train.
4. Scanner le QR code avec chaque téléphone, entrer un prénom si souhaité, puis appuyer sur « Rejoindre ». On peut aussi ouvrir l’adresse du jeu sur le téléphone et saisir les quatre lettres affichées sur le grand écran. Chaque personne connectée apparaît dans la file gauche ou la file droite.
5. Appuyer sur « Valider l’entreprise », puis choisir un chantier (à la souris, ou avec les flèches et Entrée). Appuyer sur « Lancer le chantier » sur le grand écran ou sur le téléphone du chef de chantier, le premier arrivé. Si le navigateur bloque le son, cliquer une fois sur le grand écran, puis relancer.

Avec un seul téléphone, un intérimaire automatique tient l'autre file. Sans téléphone, « Jouer au clavier » occupe les deux files, à une ou deux personnes, et affiche les touches. On peut aussi mélanger clavier et téléphones. Échap revient à l’écran précédent.

Double-cliquer sur `index.html` ne fonctionne pas : les navigateurs refusent les modules JavaScript hors d'un serveur.

## Mettre en ligne

Déposer le dossier tel quel sur n'importe quel hébergement statique en **HTTPS** (GitHub Pages, Netlify, serveur interne…). Rien à compiler, pas de base de données. `serveur.mjs` devient inutile.

Le HTTPS est nécessaire pour la vraie secousse et la vraie inclinaison du téléphone : en `http://`, les navigateurs coupent les capteurs de mouvement. Sans capteur, on frotte l'écran du doigt, et cela compte comme une secousse ; dans les virages, deux leviers apparaissent sur les bords de l'écran.

## Jouer en 4G/5G ou sur des Wi-Fi différents

Sans relais, certains réseaux empêchent les téléphones de joindre le grand écran s'ils ne sont pas sur le même Wi-Fi. Pour une présentation ouverte à tous, configurer un relais TURN, une seule fois :

1. Créer un compte gratuit sur <https://dashboard.metered.ca/signup> (20 Go par mois).
2. Dans la partie « TURN Server » du tableau de bord, créer un identifiant (« credential ») sans date d'expiration et copier sa clé `apiKey`. Ne jamais utiliser la `secretKey`.
3. Dans `js/config.js`, renseigner `relais: "https://VOTRE-APPLI.metered.live/api/v1/turn/credentials?apiKey=VOTRE-CLE"`.
4. Publier, recharger le grand écran, puis essayer avec un téléphone en 4G, Wi-Fi coupé.

Si le relais ne répond pas, le grand écran l'indique sous le code de salle. Le relais ne sert que lorsque la liaison directe est impossible ; les échanges y restent chiffrés de bout en bout.

## Les classements des entreprises

Chaque niveau a son propre classement. Une entreprise y figure avec son meilleur score d'équipe : rejouer ne cumule rien, seul un score plus élevé remplace l'ancien. Un chantier cassé ou abandonné en route compte pour les points déjà marqués. Sur l'accueil, les onglets 1 à 5 affichent les cinq premières de chaque niveau ; le bilan montre le classement du chantier joué et le score à battre.

Les classements sont enregistrés dans le navigateur du grand écran : ils survivent aux rechargements, mais ils ne sont pas partagés entre plusieurs écrans, et effacer les données du site les remet à zéro.

## Les gestes

Sur la manette, la zone d’échauffement valide les cinq gestes que vous essayez. Vous pouvez lancer la partie à tout moment.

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

## Marquer des points

Le grand écran affiche les trois premiers en direct. Sur la manette, suivez votre rang, votre série et l’écart avec la personne à rattraper. En tête, vous voyez votre avance. Les ex æquo partagent le même rang. L’intérimaire est hors classement.

- **Score individuel** — Chaque file vaut 10 000 points, même si elle comporte moins de notes. Un « Parfait » rapporte toute la valeur de la note, un « Bien » 70 %, un « Limite » 40 % et un raté 0 %. Le gain apparaît sous la zone de frappe.
- **Chantier** — Le compteur vert indique votre contribution au score collectif. Chaque geste vaut 100, 70, 40 ou 0 points, divisés par le nombre de joueurs de votre file puis multipliés par le coefficient collectif. Les bonus de synchro entre files reviennent à toute l’équipe.

## Comment ça tient le rythme

La musique sort du grand écran. Chaque téléphone cale son horloge sur celle de l'écran et juge ses propres gestes : la latence du Wi-Fi ne fausse donc pas les scores. Si vos frappes tombent régulièrement en avance ou en retard (enceinte Bluetooth, télé lente), le téléphone se recale tout seul au bout de quelques notes.

## Réseau et vie privée

Les téléphones parlent directement à l'écran (WebRTC). Pour se trouver au départ, ils passent par le serveur public gratuit de PeerJS (`0.peerjs.com`), un service tiers : il faut donc un accès internet, même en local. Ce serveur voit le code de la salle et les adresses IP, pas les prénoms ni le jeu. Un serveur de Google (`stun.l.google.com`) indique aussi à chaque appareil son adresse publique. Si la liaison directe est impossible, le relais configuré dans `js/config.js`, ou à défaut ceux de PeerJS, transmet les échanges, chiffrés de bout en bout. Certains réseaux d'entreprise bloquent WebRTC ; un partage de connexion règle alors le problème.

## Réglages

`js/config.js` : adresse publique à mettre dans le QR code, relais pour les téléphones hors du Wi-Fi et nombre maximal de joueurs.
`js/partition.js` : niveaux, tempos, notes, virages, difficulté (`casse` et `soin`, en points de machine par note).

## Composants

three.js 0.188, PeerJS 1.5.5 et qrcode-generator 2.0.4 (licence MIT). Polices Lilita One, Big Shoulders Stencil, Barlow et Barlow Condensed (SIL Open Font License) ; textes complets dans `LICENCES-TIERS.md`. Musiques et bruitages synthétisés par le jeu.

L’illustration `images/arcade-chantier.webp` (fond de l’écran de connexion des téléphones) a été créée pour le jeu avec OpenAI ImageGen et encodée en WebP (960 × 640). Le logo `images/ballast-hero.webp` est une version détourée sur fond transparent de l’illustration fournie par le créateur du jeu.
