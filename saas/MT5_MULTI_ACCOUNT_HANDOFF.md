# Brief de reprise — comptes MT5 multiples et ordres manuels

## Objectif utilisateur

Permettre à Jean-Prosper d’ajouter plusieurs comptes MT5 depuis le tableau de bord, de vérifier leur connexion et de choisir explicitement le compte cible avant chaque envoi d’ordre. Chaque ordre reste manuel : aucune stratégie ne doit envoyer ou ouvrir une position sans action et confirmation explicites dans l’interface.

## Expérience attendue

1. Dans **Paramètres → Comptes MT5**, l’utilisateur peut ajouter un compte avec un nom, un numéro/login, le serveur MT5 et le mot de passe de trading.
2. Le tableau teste le compte et affiche un état compréhensible : à vérifier, connecté ou erreur (sans révéler le mot de passe ni les détails secrets de l’erreur).
3. Le tableau peut désigner un compte de référence pour les scans de marché.
4. Au moment d’envoyer un ordre, le tableau exige le choix du compte cible et affiche le serveur et le login dans la confirmation finale.
5. Le worker MT5 reçoit uniquement les identifiants du compte nécessaires au scan ou à l’ordre sélectionné. Les journaux n’incluent jamais de mot de passe.

## Garde-fous obligatoires

- Aucun ordre automatique. Un compte ajouté, testé ou sélectionné ne déclenche jamais une position.
- Toute demande d’ordre doit conserver la confirmation explicite existante et être liée à l’identifiant du compte sélectionné dans la file.
- Le worker vérifie le login et le serveur actifs avant l’ordre; il refuse d’exécuter sur un compte différent.
- Conserver les vérifications existantes : paire autorisée, horaires, ratio minimal 2,5, taille minimale/maximale/incrément du courtier, marge disponible, calcul du risque et `order_check` MT5.
- Une analyse de marché utilise le compte de référence choisi; un ordre peut cibler un autre compte, qui doit être explicitement nommé avant confirmation.
- Ne jamais écrire des identifiants, mots de passe, clés de chiffrement, `DATABASE_URL` ou `SCANNER_API_KEY` dans Git, une capture ou les logs.
- Chiffrer les mots de passe MT5 au repos côté serveur (AES-256-GCM ou équivalent authentifié). La clé de chiffrement doit être une variable secrète Coolify séparée de Neon; elle n’est ni le mot de passe MT5 ni la clé du scanner.
- Ne jamais renvoyer le mot de passe dans la réponse destinée au navigateur. Seul un endpoint authentifié par la clé worker peut remettre au worker les identifiants d’un compte précis.
- La connexion HTTPS du tableau vers le worker doit être vérifiée. Ne pas contourner les avertissements de certificat.

## Etat technique actuel

- Dernier commit publié : `b53f938` (`Add Coolify MT5 scanner worker`).
- Le build web `npm.cmd run build` a réussi sur ce poste.
- L’image du worker Wine/MT5 n’a pas été construite ici : Docker n’est pas installé sur le poste.
- Le worker mono-compte actuel lit encore `MT5_EXPECTED_LOGIN` et `MT5_PASSWORD` depuis l’environnement. Le compose le maintient en mode ordres désactivés.
- Le Coolify de Double Structure utilise le projet `Double Structure`, environnement `production`; le panneau a figé sur l’écran de choix de ressource pendant la tentative d’ajout du worker. Aucune nouvelle ressource n’a été créée.
- Un compte démo MetaQuotes a été créé et ouvert sur MT5 Windows/mobile auparavant, mais ne jamais recopier ses identifiants dans ce brief ou dans Git.
- Le site public et l’API du worker répondent en HTTPS avec authentification attendue.

## Fichiers à examiner

- Worker : `saas/services/mt5-scanner/scanner.py`, `compose.yaml`, `Dockerfile`, `README.md`
- API ordres : `saas/apps/web/src/app/api/mt5/orders/route.ts`
- Configuration scan : `saas/apps/web/src/app/api/scanner/config/route.ts`
- Tableau : `saas/apps/web/src/components/DashboardApp.tsx`
- Middleware : `saas/apps/web/src/middleware.ts`
- Migrations Neon : `saas/migrations/`

## Travaux à réaliser dans l’ordre

1. Ajouter une migration Neon idempotente pour les comptes chiffrés, l’état de connexion et le compte de scan sélectionné; relier chaque ordre mis en file à un compte cible.
2. Créer les routes dashboard protégées par session pour lister/ajouter/supprimer/tester les comptes et choisir le compte de scan. Les réponses utilisateur ne contiennent jamais de secret.
3. Créer les routes worker protégées par `SCANNER_API_KEY` pour récupérer le compte de scan/les vérifications en attente, obtenir les identifiants du seul compte requis et publier l’état de connexion.
4. Adapter le worker à la connexion séquentielle des comptes MT5 avec le module officiel; nettoyer les secrets en mémoire autant que raisonnablement possible et ne rien logger de sensible.
5. Ajouter dans le tableau la gestion des comptes, leur état, le choix du compte avant chaque ordre et la confirmation finale nominative.
6. Garder l’exécution automatique désactivée; seuls les ordres déclenchés manuellement depuis l’interface peuvent être traités.
7. Ajouter au guide les variables secrètes requises dans Coolify, appliquer la migration Neon, publier le commit, créer la ressource Compose Coolify et vérifier les logs/heartbeat.

## Test d’acceptation

- Un compte ajouté apparaît sans afficher son mot de passe après sauvegarde.
- Un mauvais mot de passe renvoie un état d’échec sans fuite de secret.
- Un compte valide passe à « connecté » après vérification par le worker.
- L’utilisateur peut choisir le compte de scan indépendamment du compte destinataire d’un ordre.
- Sans confirmation explicite dans le tableau, aucun ordre ne quitte la file vers MT5.
- Un ordre confirmé ne peut être envoyé qu’au compte, à la paire, au sens, au lot, au SL et au TP montrés dans la confirmation.
- Les logs Coolify, réponses API publiques et commits ne contiennent aucun secret.
- Build de production web réussi; l’image et le pont sont validés sur le VPS avant d’annoncer le worker opérationnel.
