# Worker MT5 — Double Structure

Le worker tourne dans un conteneur séparé du site SaaS. Il utilise le terminal MT5 officiel sous Wine et le module Python officiel MetaTrader5. C'est un montage expérimental sous Linux : le démarrage du conteneur et la connexion réelle au serveur MetaQuotes-Demo doivent être confirmés dans les logs Coolify avant de considérer le pont opérationnel.

## Déploiement dans Coolify

Dans le projet Coolify connecté au dépôt GitHub `webmodernseo-code/DoubleStructure`, ajoute une ressource **Docker Compose** pointant sur `saas/services/mt5-scanner/compose.yaml`, branche `main`. Le contexte de build remonte à la racine du dépôt. Le worker n'expose aucun port public.

Définis `SCANNER_API_KEY` dans les variables du worker (marquée comme secret). C'est la même valeur que dans l'application web. Le mot de passe MT5 est saisi dans le tableau et n'est pas ajouté aux variables Coolify. L'application web doit également avoir `MT5_CREDENTIALS_KEY`, une clé aléatoire de 32 octets encodée en hexadécimal (64 caractères), pour chiffrer les mots de passe dans Neon. Si le site est hébergé sur Vercel, ajoute cette clé dans les variables Vercel ; elle ne va pas dans le worker.

| Variable | Valeur |
| --- | --- |
| `SCANNER_API_KEY` | La même clé secrète que celle de l'application web |
| `SAAS_API_URL` | `https://doublestructure.webmodernseo.co` |
| `MT5_ORDERS_ENABLED` | `true` pour exécuter les ordres après confirmation manuelle dans le SaaS |

Le premier build télécharge Python 3.13 et l'installateur officiel MT5 depuis leurs sources officielles. Il peut prendre plusieurs minutes. Les logs attendus après démarrage sont `MT5 connecté : compte démo … sur MetaQuotes-Demo` puis `Worker MT5 Double Structure démarré`.

## Ce que fait le worker

- Vérifie l'accès HTTPS au SaaS et sa clé secrète avant de démarrer.
- Teste les comptes ajoutés dans le SaaS et vérifie leur login et serveur avant chaque action.
- Scanne les 28 paires Forex configurées sur M30, H1, H2 puis H4, au plus une fois par intervalle (minimum 30 minutes), dans les horaires définis par la méthode.
- Envoie le statut du scan et les opportunités détectées au tableau.
- Scanne avec le compte explicitement désigné comme compte de scan.
- Exécute uniquement une demande créée après le bouton de confirmation manuelle ; il n'invente ni ne déclenche de transaction automatiquement.
- Limite son conteneur à 1 vCPU et 1,4 Go de mémoire. Il ne publie aucun port.

## Sécurité et limites

Le bouton d'envoi demande une confirmation finale avec le compte, le login, le serveur, la taille et les niveaux SL/TP. Le worker vérifie le compte actif, les horaires, le ratio minimal, le solde, le risque en EUR, la marge et les limites de volume avant l'envoi. Le choix d'un compte réel entraîne un avertissement visible. Toute nouvelle automatisation d'ordres reste hors périmètre.

Le scanner produit des pré-analyses techniques. Le calendrier économique n'est pas branché et la confirmation de la structure, de la cassure et du contexte reste manuelle. Une analyse affichée ne constitue pas un signal garanti.

Ne mets jamais le mot de passe MT5, la clé de chiffrement, la clé scanner ou la chaîne Neon dans le dépôt, un fichier `.env` suivi par Git, une capture d'écran ou un journal. Saisis le nouveau mot de passe directement dans le formulaire MT5 du SaaS ; les anciens identifiants postés dans la conversation ne sont pas utilisés.

## Développement local Windows

Le module MetaTrader5 officiel est conçu pour Windows. Sous Windows, installe les dépendances avec `pip install -r requirements.txt`, puis définis les mêmes variables dans un gestionnaire de secrets local avant de lancer `python scanner.py`. N'enregistre pas les secrets dans Git.
