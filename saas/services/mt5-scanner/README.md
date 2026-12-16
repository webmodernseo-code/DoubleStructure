# Worker MT5 — Double Structure

Le worker tourne dans un conteneur séparé du site SaaS. Il utilise le terminal MT5 officiel sous Wine et le module Python officiel MetaTrader5. C'est un montage expérimental sous Linux : le démarrage du conteneur et la connexion réelle au serveur MetaQuotes-Demo doivent être confirmés dans les logs Coolify avant de considérer le pont opérationnel.

## Déploiement dans Coolify

Dans le projet Coolify connecté au dépôt GitHub `webmodernseo-code/DoubleStructure`, ajoute une ressource **Docker Compose** pointant sur `saas/services/mt5-scanner/compose.yaml`, branche `main`. Le contexte de build remonte à la racine du dépôt. Le worker n'expose aucun port public.

Définis les variables suivantes dans les variables du worker. Les trois secrets doivent être marqués comme secrets dans Coolify :

| Variable | Valeur |
| --- | --- |
| `SCANNER_API_KEY` | La même clé secrète que celle de l'application web |
| `MT5_EXPECTED_LOGIN` | Le numéro du compte démo autorisé |
| `MT5_PASSWORD` | Le mot de passe de trading du compte démo |
| `MT5_EXPECTED_SERVER` | `MetaQuotes-Demo` |
| `SAAS_API_URL` | `https://doublestructure.webmodernseo.co` |
| `MT5_ORDERS_ENABLED` | Forcé à `false` par Compose |

Le premier build télécharge Python 3.13 et l'installateur officiel MT5 depuis leurs sources officielles. Il peut prendre plusieurs minutes. Les logs attendus après démarrage sont `MT5 connecté : compte démo … sur MetaQuotes-Demo` puis `Worker MT5 Double Structure démarré`.

## Ce que fait le worker

- Vérifie l'accès HTTPS au SaaS et sa clé secrète avant de démarrer.
- Se connecte au compte démo attendu et refuse un autre compte ou serveur.
- Scanne les 28 paires Forex configurées sur M30, H1, H2 puis H4, au plus une fois par intervalle (minimum 30 minutes), dans les horaires définis par la méthode.
- Envoie le statut du scan et les opportunités détectées au tableau.
- Limite son conteneur à 1 vCPU et 1,4 Go de mémoire. Il ne publie aucun port et n'envoie aucun ordre.

## Sécurité et limites

`MT5_ORDERS_ENABLED` reste `false` : le bouton d'envoi d'ordre ne peut donc pas exécuter de transaction. Ne l'active pas avant des essais séparés et une validation explicite. Pour tout premier essai, le worker est en lecture seule.

Le scanner produit des pré-analyses techniques. Le calendrier économique n'est pas branché et la confirmation de la structure, de la cassure et du contexte reste manuelle. Une analyse affichée ne constitue pas un signal garanti.

Ne mets jamais le mot de passe MT5, la clé scanner ou la chaîne Neon dans le dépôt, un fichier `.env` suivi par Git, une capture d'écran ou un journal. Si le mot de passe partagé précédemment est encore actif, remplace-le avant de le saisir dans Coolify.

## Développement local Windows

Le module MetaTrader5 officiel est conçu pour Windows. Sous Windows, installe les dépendances avec `pip install -r requirements.txt`, puis définis les mêmes variables dans un gestionnaire de secrets local avant de lancer `python scanner.py`. N'enregistre pas les secrets dans Git.
