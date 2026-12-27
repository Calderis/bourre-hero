// Réglages de déploiement.
export const CONFIG = {
  // Adresse mise dans le QR code. Vide = adresse de la page courante.
  // Utile seulement si la page ne peut pas connaître sa propre adresse publique (page intégrée dans un cadre).
  adressePublique: "",
  // Relais TURN, pour que les téléphones en 4G/5G ou sur un autre Wi-Fi rejoignent le grand écran.
  // Coller l'adresse donnée par Metered (gratuit, voir LISEZMOI.md), clé « apiKey » comprise :
  //   "https://VOTRE-APPLI.metered.live/api/v1/turn/credentials?apiKey=VOTRE-CLE"
  // Cette clé est faite pour être publique ; ne jamais mettre ici la « secretKey ».
  // On peut aussi donner directement une liste de serveurs : [{ urls, username, credential }].
  relais: "",
  // Nombre maximal de téléphones acceptés dans une salle.
  joueursMax: 100,
};
