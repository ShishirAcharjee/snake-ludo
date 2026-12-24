# Snake Ludo

**Play it: https://shishiracharjee.github.io/snake-ludo/**

An online board game for 2 to 4 players. One player creates a room and shares the 5-character code; everyone else joins with it. No accounts and no server to run.

Everyone has one token. Roll a 6 to bring it out (you get 2 tries per turn until then), then race from 1 to 100. You need the exact number to land on 100. A 6 gives another roll, even if it lands you on a snake. Snakes, crocodiles, quicksand, bombs and black holes slow you down; balloons, lucky stars and speed boosts help, and every sword you collect saves you once from a crocodile or a snake (but not from the moving snake). Cell 40 curses a rival 20 cells back, and one extra snake moves to a random place every 3 rounds. First to reach 100 wins, and the others play on for 2nd and 3rd place. 

There are three boards. All of them are about equally hard. The first two are the same every game:

- **Classic**: snakes, crocodiles, balloons and bombs.
- **Amazon Forest**: anacondas, black caimans, jungle vines, spider webs, whirlpools, poison frogs and a coral snake that moves around. Machetes take the place of swords, and a lucky toucan also protects you from every danger for your next 2 rolls, unless you meet a poison frog.

The third one has guests:

- **Alien Desert**: cross the sand to the oasis on 100. Rattlesnakes, quicksand, scorpions, sandstorms and 3 rockets are always in the same cells. After 2 quiet rounds the slimy Glorp land for 6 rounds and drop 2 special traps in each of them: slime (your next roll counts half), an egg (a baby alien makes you walk backwards) and a sand worm. Then those vanish for 2 rounds of peace, and the robot Zyrax come for 6 rounds with lasers (miss a turn) and plasma bombs (everyone nearby is blown back). And so on, in turns. A trap never lands on a cell with a token. The lamps on the ship show how many rounds the aliens stay.

To change a board, edit `LAYOUTS` in `js/engine.js`; its names and pictures are in `js/themes.js` and its colours in `css/style.css`.

## Put it online with GitHub Pages

Open **Settings → Pages**. Under **Branch** pick `main` and `/ (root)`, then **Save**. The game is live a minute or two later, and every push to `main` updates it.

## Play

- **Create a room**, then send friends the code or the invite link.
- Short on people? The host can add computer players, or more players sharing the same device.
- Choose the board on the start page or in the room (the host decides).
- The start page explains the rules and every cell in Bangla, one board at a time.
- Tap the corners icon for **full screen**. On Android, the menu then offers **Rotate screen**. On iPhone, use **Share → Add to Home Screen** and open the game from there.
- The host's browser runs the game, so **the host must keep the page open**.
- If someone drops out or refreshes, they can rejoin with the same code in the same browser. The computer plays for them in the meantime, and also for anyone idle for 60 seconds.

## How it works

Plain HTML, CSS and JavaScript with no build step.

| File | What it does |
| --- | --- |
| `js/engine.js` | Rules, the boards and the computer player |
| `js/themes.js` | What each environment calls its cells and how it draws them |
| `js/room.js` | Rooms, joining, reconnecting |
| `js/board.js` | Draws the board, snakes and tokens |
| `js/aliens.js` | The aliens, their ships, their traps and the rockets |
| `js/scene.js` | The sword fight animations |
| `js/ui.js` | Screens, animation, sound, full screen |
| `js/config.js` | Connection settings and the idle timer |

Browsers find each other through the free public [PeerJS](https://peerjs.com) service and then talk directly over WebRTC. Some strict office or school networks block this. To use your own PeerJS server, edit `js/config.js`.

The host's browser rolls the dice for everyone, using its cryptographic random generator. A determined host could still tamper with their own copy, so play with people you trust.

After changing the rules in `js/engine.js`, run the checks:

```bash
node tests/engine.test.js && node tests/simulate.js
```

When you change a script or the stylesheet, raise the `?v=22` number in `index.html` so players' browsers load the new version.

## Android app

`android/` is an app with a look of its own around the same game. It plays offline against the computer or with friends passing one phone around, and online in the same rooms as the website, so app and browser players can mix.

| File | What it does |
| --- | --- |
| `android/web/index.html`, `app.css` | The app's page and its look, on top of `css/style.css` |
| `android/web/worlds.js` | The landscape behind each board |
| `android/web/app.js` | Offline games, sheets, vibration, the Back button, coming back to a game after the app was closed |
| `android/app/src/main/java/…/MainActivity.kt` | Shows the page; full screen, sharing, invite links, keeping the screen on |
| `android/app/src/main/java/…/RoomService.kt` | Keeps a room open for about 3 minutes while you are in another app, for example to send the code |

The build copies `js/`, `css/` and `fonts/` into the app, so a change to the rules or boards reaches both. The ids in `android/web/index.html` have to match the ones `js/ui.js` looks for.

To give the app recorded sounds, put any of these in `android/music/` before building. What is missing falls back to the website's own sounds. That folder is not in the repository, because this repository is public and most songs and sounds may not be shared.

| File | When it plays |
| --- | --- |
| `theme.mp3` | On the start and room screens |
| `dice.mp3` | Rolling the dice |
| `bad.mp3` | Snake and crocodile bites, and every other cell that hurts |
| `sword.mp3` | Finding a sword, and winning a fight with it |
| `chest.mp3` | Lucky star and lucky toucan |
| `bonus.mp3` | Balloon or vine, speed boost or canoe, rocket |

To build it, open the `android` folder in Android Studio and press Run, or with the Android SDK installed:

```bash
cd android && ./gradlew assembleRelease
```

The app is then in `android/app/build/outputs/apk/release/app-release.apk`. Raise `versionCode` and `versionName` in `android/app/build.gradle.kts` for every update.

Builds are signed with `android/test.keystore`, a public test key that is fine for sharing the file with friends. The Play Store needs a private key of your own: create one in Android Studio (**Build → Generate Signed App Bundle**), keep it out of the repository, and name it in `android/keystore.properties` with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`.

## Credits

- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Networking: [PeerJS](https://peerjs.com), MIT
- Fonts: Baloo 2 and Baloo Da 2, SIL Open Font License
