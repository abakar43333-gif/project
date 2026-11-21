# Mise en ligne de SkyFly

Le site (HTML) est sur **GitHub Pages**. Le backend (recherche de vols, réservation) doit être hébergé séparément : on utilise **Render** (gratuit).

## 1. Envoyer le projet sur GitHub
Poussez les fichiers sur la branche `main` de votre dépôt (le workflow publie le site sur Pages).
Vérifiez que `backend/.env` n'est PAS envoyé (il est dans `.gitignore`).

## 2. Créer le service sur Render
1. Créez un compte sur render.com et connectez votre compte GitHub.
2. **New → Blueprint**, choisissez votre dépôt : Render lit `render.yaml`.
   (Sinon : New → Web Service, Root Directory `backend`, Build `npm install`, Start `npm start`.)
3. Renseignez les variables demandées :
   - `DUFFEL_ACCESS_TOKEN` : votre token Duffel **test** (régénérez-en un nouveau).
   - `SUPABASE_ANON_KEY` : la clé publique de `supabase-config.js`.
4. Attendez « Live », puis ouvrez l'adresse du service (`https://xxxx.onrender.com`).
   Vous devez voir : `{"message":"SkyFly Airlines API is running."}`

## 3. Dire au site où est le backend
Dans `backend/config.js`, remplacez `https://REMPLACEZ-PAR-VOTRE-SERVICE.onrender.com`
par l'adresse de votre service Render, puis poussez sur GitHub.

## 4. Autoriser la connexion sur le site en ligne (Supabase)
Supabase → **Authentication → URL Configuration** :
- Site URL : `https://abakar43333-gif.github.io/project/`
- Redirect URLs : ajoutez la même adresse.

## 5. Tester en ligne
Ouvrez le site sur GitHub Pages : recherche (avec autocomplétion), connexion, réservation, My Reservations.

## À savoir
- Le plan gratuit de Render s'endort après ~15 min : la première recherche peut prendre 30 à 60 s.
- Si l'adresse de votre site GitHub Pages est différente, changez `ALLOWED_ORIGINS` (sans `/project`) dans Render.
- Le mode test Duffel ne débite aucune carte.
