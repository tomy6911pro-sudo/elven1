ELVEN narrator page update
===========================
Copy these folders/files into your existing public_html/elven/ directory,
keeping the same folder structure. Replace:
  src/ui/MainMenu.js
  css/main.css
Add:
  assets/images/village-intro.png
  assets/images/elder.png
  assets/images/parchment.png
  assets/audio/narration.mp3
  assets/audio/village-music.mp3

No changes to index.html or the game engine are required.
The existing index.html already loads src/ui/MainMenu.js and css/main.css.

Audio behavior:
- background music plays at 7.5% volume (the quiet bed level used under Aren's dialogue on the bridge)
- narrator starts after the elder and parchment entrance
- background music fades out when narration ends (or when narration is skipped)

The Continue button currently dispatches the event "elven:story-complete".
Connect that event to the next playable scene when that scene is ready.
