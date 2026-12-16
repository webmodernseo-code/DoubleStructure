# Worker Python MT5 - Double Structure Scanner

## Etat actuel

Le SaaS est heberge sur le VPS via Coolify, mais ce worker n'est pas encore deploye sur ce VPS. Le paquet Python officiel `MetaTrader5` exige un terminal MT5 sous Windows. Le worker documente ici fonctionne donc sur Windows, avec le terminal MetaTrader 5 ouvert et connecte au compte demo autorise. L'essai Ubuntu/Wine reste experimental et ne constitue pas une installation operationnelle.

Le pipeline et le journal en production demarrent vides. Les analyses automatiques et l'envoi d'ordres vers MT5 ne sont pas fonctionnels tant que le certificat TLS public n'est pas valide et qu'un worker compatible n'est pas en fonctionnement.

## Installation Windows

```powershell
cd "C:\Projet web\Double structure\saas\services\mt5-scanner"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Dans `.env`, renseigner :
- `SAAS_API_URL=https://doublestructure.webmodernseo.co`
- `SCANNER_API_KEY` : la meme cle que la variable de production Coolify
- `MT5_EXPECTED_LOGIN` : le numero du compte demo autorise
- `MT5_EXPECTED_SERVER=MetaQuotes-Demo`

Ne jamais mettre le mot de passe MT5 dans ce fichier. Le worker doit lire le terminal MT5 deja ouvert sur le compte demo. Il refuse tout compte qui ne correspond pas au serveur et au login configures.

## Lancement

1. Verifier que le compte demo est bien connecte dans MT5.
2. S'assurer que le domaine repond avec un certificat HTTPS public valide.
3. Lancer `python scanner.py`.

Le worker scanne les 28 paires Forex sur M30, H1, H2 et H4 dans la fenetre autorisee. Il envoie les analyses au SaaS et traite la file MT5 uniquement apres confirmation manuelle dans le tableau et si les garde-fous acceptent l'ordre. Cela ne fonctionne pas depuis MT5 mobile seul : le terminal MT5 et le worker doivent rester connectes sur Windows ou sur un hote Windows compatible.

Le worker refuse HTTP sauf pour `localhost`. Ne pas desactiver la verification TLS pour contourner un certificat invalide.
