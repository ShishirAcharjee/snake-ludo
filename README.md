# Snake Ludo

**Play it: https://shishiracharjee.github.io/snake-ludo/**

An online board game for 2 to 4 players. One player creates a room and shares the 5-character code; everyone else joins with it. No accounts and no server to run.

Everyone has one token. Roll a 6 to bring it out (you get 2 tries per turn until then), then race from 1 to 100. You need the exact number to land on 100. A 6 gives another roll, and a snake does nothing if a 6 took you there, but three 6s in a row take you back to where you were before the first of them, and your turn ends. Snakes, crocodiles, quicksand, bombs and black holes slow you down; balloons, lucky stars and speed boosts help, and every sword you collect saves you once from a crocodile or a snake (but not from the moving snake). Cell 40 curses a rival 20 cells back, and one extra snake moves to a random place every 3 rounds. First to reach 100 wins, and the others play on for 2nd and 3rd place. 

There are three boards. The first two are equally hard and the same every game:

- **Classic**: snakes, crocodiles, balloons and bombs.
- **Amazon Forest**: anacondas, black caimans, jungle vines, spider webs, whirlpools, poison frogs and a coral snake that moves around. Machetes take the place of swords, and a lucky toucan also protects you from every danger for your next 2 rolls, unless you meet a poison frog.

The third one is different every time:

- **Alien Planet**: find the way home to Earth across a glowing alien world. The board has 5 rockets to ride and nothing else at first. After one quiet round the slimy Glorp land for 6 rounds and add more traps in each of them, up to 21: slime (your next roll counts half), an egg (a baby alien makes you walk backwards) and a space worm. Then the traps vanish for one round of peace, and the robot Zyrax come for 6 rounds with lasers (miss a turn), teleporters (swap places with a rival) and plasma bombs (everyone nearby is blown back). And so on, in turns. A trap never lands on a cell with a token. The lamps on the ship show how many rounds the aliens stay.

To change a fixed board, edit `LAYOUTS` in `js/engine.js`; its names and pictures are in `js/themes.js` and its colours in `css/style.css`.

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
| `js/space.js` | The aliens, their ships and their traps |
| `js/planet.js` | Paints the alien planet behind the board |
| `js/scene.js` | The sword fight animations |
| `js/ui.js` | Screens, animation, sound, full screen |
| `js/config.js` | Connection settings and the idle timer |

Browsers find each other through the free public [PeerJS](https://peerjs.com) service and then talk directly over WebRTC. Some strict office or school networks block this. To use your own PeerJS server, edit `js/config.js`.

The host's browser rolls the dice for everyone, using its cryptographic random generator. A determined host could still tamper with their own copy, so play with people you trust.

After changing the rules in `js/engine.js`, run the checks:

```bash
node tests/engine.test.js && node tests/simulate.js
```

When you change a script or the stylesheet, raise the `?v=18` number in `index.html` so players' browsers load the new version.

## Credits

- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Networking: [PeerJS](https://peerjs.com), MIT
- Fonts: Baloo 2 and Baloo Da 2, SIL Open Font License
