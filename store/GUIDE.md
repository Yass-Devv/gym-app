# Publier YASS-GYM

Textes et visuels : `store/FICHE.md`.

## Avant d'envoyer

1. Créer sur https://yass-gym.onrender.com un **compte de démonstration** réservé aux validateurs, avec quelques séances et repas. Son e-mail et son mot de passe se saisissent dans les deux consoles, jamais dans ce dépôt (il est public).
2. Activer « mot de passe oublié » : `BREVO_API_KEY` et `MAIL_FROM` dans Render.
3. Pendant la validation, éviter la mise en veille du serveur (offre Render payante) et vérifier que la base Supabase n'est pas en pause. Un serveur muet est un motif de refus.

## Google Play

Compte développeur : https://play.google.com/console (25 $ une fois, vérification d'identité).

1. Créer l'appli : nom, français, application, gratuite.
2. Le fichier à envoyer : `android/app/build/outputs/bundle/release/app-release.aab`. Pour le refaire : augmenter `versionCode` dans `android/app/build.gradle`, puis `npm run app:android:release`.
3. Accepter la signature par Google Play (Play App Signing).
4. Un compte **personnel** récent doit d'abord faire un test fermé avec au moins 12 testeurs pendant 14 jours d'affilée, avant de demander la mise en production. Les conditions exactes sont affichées dans la console.

**Sauvegarder** `android/keystore.properties` et `android/yassgym-upload.jks` hors de ce Mac (gestionnaire de mots de passe, disque externe). Ils ne sont pas dans git. En cas de perte, il faut demander à Google de réinitialiser la clé.

### Sécurité des données

Données chiffrées en transit : oui. Suppression possible : oui (adresse dans la fiche). Partage avec des tiers : non (hébergeurs et envoi d'e-mails agissent comme prestataires).

| Donnée collectée | Obligatoire | Usage |
|---|---|---|
| Nom (prénom), adresse e-mail | oui | Gestion du compte, fonctionnement |
| Infos de santé (poids, taille, repas, zones sensibles) | en partie | Fonctionnement, personnalisation |
| Infos de fitness (séances, pas) | en partie | Fonctionnement, personnalisation |
| Photos (photo de profil) | non | Fonctionnement |

### Autres déclarations

- Applis de santé : activité et fitness, nutrition et gestion du poids. Ce n'est pas un dispositif médical.
- Autorisation « Activité physique » : compter les pas et écarter les trajets en véhicule, à la demande de l'utilisateur.
- Public cible : 13 ans et plus. Publicité : non. Accès à l'appli : donner le compte de démonstration.

## App Store

Programme développeur : https://developer.apple.com/programs (99 $ par an).

1. Sur https://appstoreconnect.apple.com : Apps → + → Nouvelle app. iOS, français, identifiant `com.yassgym.app` (à enregistrer d'abord dans developer.apple.com → Identifiers s'il n'est pas proposé).
2. Utilisateurs et accès → Intégrations → API App Store Connect : créer une clé avec le rôle **Admin** et télécharger le fichier `.p8` (une seule fois possible).
3. Sur GitHub : Settings → Secrets and variables → Actions, ajouter :

| Secret | Valeur |
|---|---|
| `ASC_KEY_ID` | identifiant de la clé |
| `ASC_ISSUER_ID` | Issuer ID, au-dessus de la liste des clés |
| `ASC_KEY_P8` | tout le contenu du fichier `.p8` |
| `APPLE_TEAM_ID` | Team ID (developer.apple.com → Membership) |

4. GitHub → Actions → TestFlight → Run workflow. L'appli arrive dans TestFlight après traitement par Apple. Xcode n'est pas nécessaire.
5. La tester sur un vrai iPhone avec TestFlight, surtout le podomètre, puis l'associer à la version et envoyer en validation.

### Confidentialité de l'app

Suivi (tracking) : non. Données liées à l'identité, usage « fonctionnement de l'app » : nom, adresse e-mail, santé, forme, photos.
Classification d'âge : répondre au questionnaire. Chiffrement : déjà déclaré dans l'appli (exempté).
