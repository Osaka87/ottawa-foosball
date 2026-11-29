# Ottawa Foosball Master

Live league results for the Ottawa foosball winter and spring leagues.

- Players register with email, password and nickname, then join a league with its code.
- Results update live on every phone; each result shows who saved it, with a full change history.
- Scan a paper score sheet: the app reads the scores (Gemini via Firebase AI Logic) and keeps the photo as proof.
- Organizers manage teams, tiers per rotation, tier bonus, calendar, schedule, and can lock results as final.

## Files
- `index.html` – the whole app. Settings (app name, Firebase config) are at the top of the script.
- `firestore.rules` – paste into Firebase console > Firestore > Rules and Publish.

## Hosting
GitHub Pages (Settings > Pages > Deploy from branch `main`, `/ (root)`).
Add `osaka87.github.io` to Firebase > Authentication > Settings > Authorized domains.
