# Trapitos

A 3D browser game set in Buenos Aires. You play a *trapito*, one of the people who wave a rag on the street, guide drivers into a parking spot and ask for a tip.

**[Play it here](https://www.trapitos.xyz)**. It is free and there is nothing to install.

![La Boca](docs/la-boca.jpg)

Whistle at a car, wave it back towards the kerb, shout "¡ahí!" at the right moment and choose how much to charge. The closer the car ends up to the kerb, the better the tip. With the money you buy upgrades and take over new neighbourhoods, from La Boca to the Obelisco.

You start with a shirt, a pair of worn alpargatas and a torn rag. From there:

- **Clothes.** You buy them on the phone and see them on your character. Each neighbourhood has a dress rule, so money alone does not open it.
- **Things to sell.** Clean a windscreen, or offer lollipops, gummies, coffee or flowers. Each driver gives a hint about what they want. If a driver does not pay, you can also break the window, take something and sell it to someone else.
- **Your girlfriend.** Some days Yamila turns up and wants to know where you were. She knows how much you made and what you are wearing. Pick your answers, pay up or give her flowers. She remembers how it went.
- **Your own crew.** Hire people from your phone, put them on corners and choose your cut. Squeeze them and they betray you. Other gangs attack the corners, and the police chief wants money. They keep earning while the game is closed.
- **Neighbourhoods.** Each one has its own music, street noise, events and talk.

| Sell to drivers | Buy clothes | Pick a neighbourhood |
|---|---|---|
| ![Offer tray](docs/sales.jpg) | ![Phone shop](docs/phone.jpg) | ![City map](docs/map.jpg) |

The menus are in Spanish or English. They start in Spanish and you can switch on the title screen. The voices and what people say in the street are in Argentine Spanish, on purpose.

## Run it

You need [Bun](https://bun.sh) (npm works too).

```bash
bun install
bun run dev
```

Then open http://localhost:5188 for the landing page, or http://localhost:5188/play/ for the game. The game needs WebGL 2. It picks a graphics level for your machine when it loads.

For automated checks, open http://localhost:5188/play/?rapido. It starts a day at once, with no warm-up and no flights, so the first frames can stutter. Do not use it to measure speed or memory. The game runs in an iframe. In there, `window.T` holds the world, and `T.mode === 'juego'` means it is ready. This works only with `bun run dev`.

`bun run build` type-checks the code and writes the static site to `dist/`.

## Controls

| Key | Action |
|---|---|
| W A S D | Walk, or guide the car while it parks |
| Shift | Run |
| Q | Whistle at a car |
| E | Use, talk, offer |
| Space | "¡Ahí!", stop the car |
| F | Whip the rag |
| 1 2 3 | Choose a price |
| Tab | Open or close the phone, where you spend the money |
| M | Open or close the city map |
| P | Photo mode |
| Esc | Pause |

On a phone, turn it sideways. The left thumb walks and the right thumb looks around. The actions are buttons on the screen. Gamepads work too.

## How it is built

TypeScript, [three.js](https://threejs.org) and Vite. There is no game engine and no UI framework.

| Folder | What is in it |
|---|---|
| `src/play` | The game itself: a day on the block, jobs, thieves, tow trucks, errands |
| `src/city` | Streets, buildings and landmarks, built from the city's open block data |
| `src/cars` | Traffic, parking and driving |
| `src/people` | The player, the crowd, cloth and animation |
| `src/look` | Sky, light, shadows, reflections, rain and post-processing |
| `src/sound` | Music, voices and street noise, all synthesised in the browser |
| `src/hud` | Menus and on-screen text |
| `src/landing` | The landing page: styles, pictures and films |
| `src/legal` | The page at `/legal`: contact, terms and privacy |
| `src/online` | Trapitos ONLINE: the account page at `/online`, the banner and waitlist on the other pages, and the online mini games |
| `scripts` | Offline tools that turn the source models and city data into `public/a` |

The scripts read from `assets-raw/`, which is not in the repo because it is over 1 GB. You only need it to rebuild the assets. The game runs with what is already in `public/`.

## Accounts

`/online` uses seven routes in `api/auth`: `POST signup`, `POST login`, `POST logout`, `POST forgot`, `POST reset`, `GET me` and `POST look`. The mini games use `GET room`. The session is a signed token in an HttpOnly cookie that lasts 30 days, or 180 when the player checks "Remember me" at log-in. The server needs `DATABASE_URL` and `JWT_SECRET`. `bun run users` makes the tables if they are missing and lists the accounts.

A player who forgets the password asks for a link by email. It works one time, for 24 hours, and a new password closes the old sessions. [Resend](https://resend.com) sends the email from `mail.trapitos.xyz`, with the template `password-reset`, which you edit in their dashboard. The server needs `RESEND_API_KEY`, a key that can only send. If the email does not arrive, run `bun run reset <email or player name>` and send the link that it prints only to the email of the account, because the link opens that account.

The `tries` table limits log-ins, sign-ups, new passwords and card payments in windows of 15 minutes. The limits are in [api/_lib/limits.ts](api/_lib/limits.ts). The table keeps a code in place of the email or the address.

The first time that a player enters, the page asks for a trapito: a man or a woman, hair, face, skin marks, body and colors. The account keeps it in the `look` column. [src/persona.ts](src/persona.ts) has the options and the limits, and the server uses the same file to check them. Add new options at the end of a list, or the accounts change their look. Put a new option in `ADDED_LATER` too, or the accounts that do not have it lose their trapito. `node scripts/build-face.mjs` makes the clean face, `src/people/cara.webp`, from the head in `public/a/trapito.glb`.

An account pays before it makes a trapito: 19,999 pesos each 12 months, as a Mercado Pago subscription that renews by itself. The player pays on the Mercado Pago page or with a card on ours, where the card form is also from Mercado Pago and our server gets only a token. `POST /api/pay` answers with the address of their page or charges the card, `GET /api/pay` reads the state and `POST /api/pay/cancel` stops the renewal. Each account has a Mercado Pago plan of its own, and the plan tells who paid. The `subscriptions` table keeps the plan and the date until which the account is paid. `bun run users` makes it. The first payment of an account sends a thank-you email, with the Resend template `welcome`. A renewal sends none. The server asks Mercado Pago when a player comes back, so there are no webhooks. It needs `MERCADOPAGO_ACCESS_TOKEN`, and `VITE_MERCADOPAGO_PUBLIC_KEY` for the card form. Use the test ones outside production. Mercado Pago does not accept `localhost` as the address to come back to.

A player needs a paid account and a trapito to play online. `GET room` gives a ticket that lasts two minutes and carries the id of the account, the player name, the look and the XP. An account has one seat: when it enters again, the room server closes the first one. The API signs the ticket with a key that it makes from `JWT_SECRET`, and the [room server](https://github.com/tomcerdeira/trapitos-server) checks it with the public half. If `JWT_SECRET` changes, change `TICKET_PUBLIC_KEY` there too. `bun run dev` does not serve `api`, so a mini game does not open there.

`/online` shows a card for each mini game. A card opens the lobby, which is the block itself with a list of the players. The room server puts together the people who wait. The match starts when all the places are full. After 20 seconds the server fills the empty places with bots. The lobby is in the street of the match. It explains the objects and what crosses that street. The pictures of the dangers are in `src/hud/peligros`. Ten seconds after a match, or fifteen in El último en la calle, the server takes its players to the next lobby, in another place.

A player gets XP for what they do in a match: 10 for a hit, 25 for a rival out, 20 for a corner, 10 for an object, 50 for the match and 100 more for a win. The numbers are in `constants.ts` of the room server. At the end of a match the room server gives each player who moved the ID of a result. The game sends that ID to `POST /api/progress`. The API asks the room server for the result, checks that it belongs to the account and saves one row in the `results` table, so the game never says how much XP it earned. Each row has the ID of the mini game, so other mini games use the same table. `GET /api/progress` adds up the rows. [src/levels.ts](src/levels.ts) turns XP into a level: 300 XP for level 2, and 100 more for each level after that. The API needs `VITE_ROOM_URL`. `bun run users` makes the table.

There are three mini games. The first is Copá la cuadra. The card asks for the size of the teams, from `/play/#copa-la-cuadra-1v1` to `/play/#copa-la-cuadra-4v4`. Two teams fight for three corners of the block. The room server decides the hits, the pushes and the score. `src/online/match.ts` draws them and `src/hud/match.ts` shows the score. Each room is in one of the eight neighbourhoods. The room server picks it. `src/online/places.ts` has the streets.

Every 20 seconds an object falls in the street. With the wet rag, the next hit pushes twice as far. With the mate, the player runs faster for 10 seconds. The cones close the nearest corner to the rivals for 10 seconds. `src/online/drops.ts` draws them. When a team gets to 70 points, or 30 seconds before the end, the middle corner starts to give double points. In each neighbourhood something different crosses the street and throws out the players in its way, like a bus in El Obelisco or football fans in Núñez. A red band on the road shows its way 3 seconds before. `src/online/passers.ts` draws it, `src/online/horse.ts` moves the horses and `src/online/dust.ts` draws the dust, the sparks and the papers.

The second mini game is El último en la calle, for 4, 6 or 8 players: `/play/#el-ultimo-en-la-calle-4`, `-6` or `-8`. Each player is alone. The street has three lanes. A lane turns red, and then cars or a bus come down it. A hit with the rag pushes a rival to another lane, and only a car takes a life. A long press grabs the rival. A player with no lives sees the street from above, and picks what comes next and its lane. Dogs, a protest and a soda truck also come down the street. The last one with lives wins, and then the game shows the best crash again. `src/online/street.ts` draws the match, `src/online/visitors.ts` draws the dogs and the protest, `src/online/tape.ts` keeps the messages for the replay, `src/online/neighbors.ts` has what the neighbors shout, `src/online/fight.ts` draws the rag hits of both games and `src/hud/street.ts` shows the players and their lives. The numbers at the top of `src/online/street.ts` and `src/online/visitors.ts` must be the same as in `constants.ts` of the room server.

The third mini game is Captura el trapo, from `/play/#captura-el-trapo-2v2` to `-4v4`. Each team has a giant rag on a pole. A player takes the rag of the other team and carries it to their own pole. The first team with 3 wins. A player with the rag runs slower and cannot hit, and the hit button throws it to a teammate. In the last 45 seconds each rag counts 2. Space makes a short dash, and nobody can hit the player while it lasts. The trampolines throw a player over the walls to the yellow circle. This game does not use the streets of the other two. It has seven spots: the pitch of La Bombonera, the pitch of El Monumental, El Obelisco, Plaza Dorrego, El Planetario, La Floralis and La Feria de Mataderos. Puerto Madero has none, because nobody can walk on its bridge. `src/online/arenas.ts` has the center, the angle and the size of each spot. The room server has the walls of each one, and `arenaMap()` in the console of `bun run dev` makes them. `src/online/match.ts` has what this game shares with Copá la cuadra, `src/online/banners.ts` draws the rags and who carries them, `src/online/flag.ts` moves their cloth, `src/online/field.ts` puts the fences, the fans, the piles of tires and the trampolines, `src/online/grid.ts` finds the way to the pole, and `src/online/corners.ts` draws the corners.

## Hosting

The site is static. The live game loads the big files in `public/a` from [jsDelivr](https://www.jsdelivr.com), at the commit written in `COMMIT` in [src/files.ts](src/files.ts). If that fails, it loads them from its own domain. When you change a file in `public/a`:

1. Run `node scripts/build-small.mjs` to make the half-size copies for phones.
2. Commit the files.
3. Make a second commit that holds only `public/a`, and push it as a tag. jsDelivr refuses a commit over 50 MB, and a normal commit of this repo is bigger:

   ```sh
   export GIT_INDEX_FILE=$(mktemp -d)/index
   git read-tree --prefix=public/a/ HEAD:public/a
   commit=$(git commit-tree "$(git write-tree)" -m "chore: game files for the CDN")
   unset GIT_INDEX_FILE
   git tag "assets-cdn-$(date +%F)" "$commit" && git push origin "assets-cdn-$(date +%F)"
   echo "$commit"
   ```

4. Put that hash in `COMMIT`, then deploy. Never delete these tags: the live game and old tabs load their files from them.

## License

The code is under the [MIT license](LICENSE).

The 3D models, textures, map data and font belong to their authors and keep their own licenses. They are listed in [src/credits.ts](src/credits.ts) and on the credits page in the game. Most models are CC BY 4.0, so keep the credits if you reuse them.

The profile pictures in `src/hud/caras` belong to the players who proposed ideas. They are not under the MIT license. If one is yours and you want it out, open an issue.
