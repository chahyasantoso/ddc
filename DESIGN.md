# Design

How DDC looks, moves and speaks. Read this before you change anything a visitor sees, and change it here first if a rule has to change.

It was written for RODA, the main page at `/`. [The admin panel](#the-admin-panel) says which parts of it hold there.

## The idea

One wheel rolls from Surabaya to Bandung and is the letter O of every word on the way. The page is paper, the wheel is not.

1. **The round thing is real, everything else is flat paper.** Real means 3D, or cut out of the ride's own photos. Paper means flat colour, clean cut edges and a soft shadow.
2. **Nothing moves unless the wheel causes it.** It pulls, rolls over, lands on, pushes or drains. If you can't say what the wheel did, the move doesn't belong here. The one exception is the visitor's own hand, see [The hand](#the-hand).
3. **Each stop has one word, one colour and one round thing.**

A new scene, prop or effect has to pass all three.

## Colour

The values live in `src/roda/theme.ts` and nowhere else. The page gets them as CSS variables (`--yellow`), the code as `COLOR.yellow`.

| Scene | Ground | Word | Caption | Round thing |
|---|---|---|---|---|
| RODA, the list | `yellow` | `ink` | `ink` | the wheel |
| GASPOL, Surabaya | `coral` | `cream` | `ink` | the wheel |
| NASGOR, Nganjuk | `night` | `yolk` | `cream` | plate of nasi goreng |
| WONOSOBO | `sky` | `navy` | `navy` | four market baskets |
| SOTO, Purwokerto | `lime` | `red` | `ink` | two bowls of soto |
| GOMBLANG | `jungle` | `bamboo` | `cream` | the wheel |
| BYUR! | `water` | `foam` | `ink` | inner tube |
| BASO, Tasikmalaya | `pink` | `cream` | `paper` | bowl of mie baso |
| NGODING, Bandung | `blue` | `cream` | `cream` | loading spinner |
| All photos | `yellow` | none | `ink` | the wheel |

- One ground fills the screen. Neighbouring scenes must differ at a glance, because the change of colour tells you that you have arrived.
- Props use the scene's own colours plus the paper reds, blues and creams in `assets-src/roda/props.mjs`. No gradients on paper, apart from soft shadows and shading.
- Captions need a contrast of at least 4.5 to 1 on their ground, and words at least 3 to 1. GASPOL (2.6) and BYUR! (2.7) are below that. They stay because the captions name the place too. Don't add a third.

## Type

| Use | Face | Size |
|---|---|---|
| The word | Bowlby One, capitals | As large as the window allows, set by `lettering.ts` |
| Place names, caption titles | Bowlby One | About 1.1 to 1.25 times the text |
| Captions, hints, buttons | Gabarito, 500 to 700 | 13 to 24 px, by the height of the window |

- Every O in a word is a hole of the same size as the wheel. Never type an O where the wheel should be.
- A word gets one line on a wide window, and two on a phone where it doesn't fit.
- Captions beside a scene stay under about 55 characters a line, and never lie over a face, the word or the round thing.

## Photos

The photos are the story. Everything else makes room for them.

| Kind | Where | How it looks |
|---|---|---|
| Flat print | GASPOL, WONOSOBO, SOTO, BASO, NGODING | White edge, soft shadow, stands and falls like the other paper |
| Curved print | NASGOR, the falls, the pool, the last wheel | A card with a thickness that bends and catches light |

- **A curve needs a reason you can see.** In NASGOR the photos stand in a ring on a turning table, so each one is bent exactly as far as that ring is round. The ring itself is never drawn: only the photos show it. The plate stands on the cloth in the middle, and the photo to read stops in front of it. It may hide a part of the plate, but the food has to show over it and on both sides. On the falls the air bends them, in the pool the water does, on the last wheel the rim does. A photo that bends on its own looks broken.
- **One scene, one point of view.** Things that stand together share an axis and an eye. What lies down leans back, so you look down on it. `table.ts` holds this for NASGOR.
- The edge is 11/260 of the width. Portraits show at 3:4, landscapes at 4:3.
- Never show an empty or a wrong picture while one loads. Show the small copy that the page already has.
- **People are never altered**: no filters on faces, no cutting apart, no generated pictures. The one cut-out, the rider in GASPOL, follows the outline and changes nothing inside it.
- Never show a real number plate.
- The photos stay in Cloudinary. Don't commit them.
- The rider and the dishes in the Os are cut out of the photos in `src/roda/cuts.ts`. Those photos can't be deleted while a picture depends on them.

### Which photos, and how many

Chahya chooses in the admin panel in which section a photo shows. The first ones in the order of the ride get the places.

| Section | Most photos |
|---|---|
| GASPOL | 2 |
| NASGOR | 5 |
| WONOSOBO | 3 |
| SOTO | 6 |
| GOMBLANG and BYUR! | 12 |
| BASO | 6 |
| NGODING | 13, five of them on the big screen |

- A section has to look finished with any number up to that, also with none. Fewer photos stand in the middle or at both sides, never with a hole where one is missing, and each rests longer.
- Every photo is on the last wheel, in the gallery and in the plain story, whether it has a place or not.
- A caption too long for its place ends in dots. The gallery shows the whole of it.

### Opening a photo

A tap on any photo opens it. It's the same sheet of paper all the way, never a copy that appears.

- **The wind takes it.** The sheet lifts by a corner, bends in waves that run through it, shows its white back, goes round once and smooths out in its place. Paper bends but never stretches. A few thin lines in the air show the wind. It takes 1.65 seconds, and 1 second back.
- **It lands on a pile of prints**, on a table in the colour of the scene. The next two photos stick out from under it. Nothing holds them down: no tape, no pins.
- The wheel is printed on the table, and turns when a photo passes. On dark grounds it's printed in `cream`, on the others in `ink`.
- The caption is a torn receipt. The round yellow sticker has the place and the count.
- Only opening and closing are a show. Next and previous take a quarter of a second, and stay in the section. On the last wheel they go through all photos.

## Paper

- A prop is a few flat sheets, drawn in `props.mjs`, each with its shadow on the one below. No outlines, no textures from photos.
- Paper lies flat until the wheel wakes it. Then it stands up on its lower edge, a little too far first (`wake` in `curves.ts`).
- When the next ground rolls in, what stood on the old one is thrown by the wheel (`swept` in `grounds.ts`). Only captions fade.
- Things from Java, drawn from what you would meet there: a warung awning, kerupuk tins, payung geulis from Tasikmalaya, bamboo gates. No generic travel icons.

## Motion

- The scroll is the only timeline. `V` in `timeline.ts` has every moment in hundredths of a screen, and scrolling back plays it backwards.
- Under a finger the story has a top speed, and a flick dies away soon (`pace.ts`). However hard it is, one flick carries the story about one screen, so no scene is only a flash.
- Weight comes first. Heavy things ease in and out (`io`), thrown things slow down (`out`), paper springs past its place once (`spring`). Only letters that the wheel has hit may wobble.
- Things in a group follow each other by 2 to 7 hundredths of a screen, nearest to the wheel first. They never start together.
- Cards fly along a path that belongs to the place they settle in: a spiral around the plate, a fan out of the bowl, a ring on the water, the rim of the wheel.
- A scene change has layers that move at their own speed. What is near passes fast, what is far hardly moves. GOMBLANG into the falls is the example: dark leaves rush past, bushes slide apart, far trees stand almost still.
- Something from the old scene goes on into the next. Usually it's the wheel, turned into the next round thing.
- Only small things may move without the scroll: steam, water, the spinner, photos that sway or float. A photo that a visitor opens is the exception.
- Give each photo a rest in front, long enough to read its caption, before the next one comes.

## The hand

A visitor can play with the photos. It's an extra to find, never something the story needs.

| Scene | What a pull does |
|---|---|
| GASPOL, WONOSOBO, SOTO, BASO | The photo comes along. Letters dodge it, plants, parasols and bottles bend away, the paper umbrellas spin |
| GOMBLANG's falls, BYUR! | The same, and it throws up water |
| NASGOR | The table turns, with its photos, cloth and plate |
| NGODING, the last wheel | Nothing new: there the photos have their seats, and the wheel turns by hand already |

- What gives way is paper. The wheel, the food and the large things far off stay as they are.
- Let go, and everything returns to where the scroll has it. What was pushed swings past its place once.
- A tap still opens the photo. On a touch screen a swipe up always scrolls, also when it starts on a photo. Only a swipe that starts sideways pulls.

## Words

- Indonesian, first person, warm and a little cheeky, the way chahya talks. One or two sentences: "Kadang foto terbaik justru waktu saya lupa ada kamera."
- Everyday words over brochure words. English stays where chahya would use it (selfie, deadline, developer).
- Chahya's own captions win over anything written for chahya. New ones need chahya's yes before they go live.
- Don't name a shop or a person that chahya hasn't named.
- Buttons and hints say what happens: "Ketuk foto: zoom. Geser: iseng."

## Phones first

- Design at 412 × 780, then check 375 × 667, 1280 × 720 and a phone on its side.
- Text, photos and round things must not cover each other at any of these sizes.
- Anything you can tap is at least 44 px across.
- A phone can hold about one scene of drawings. How to stay inside that is in [`src/roda/README.md`](src/roda/README.md#what-a-phone-can-hold).

## For everyone

- With reduced motion set, the scroll still tells the story, but nothing moves by itself.
- Without JavaScript or WebGL, or if RODA fails to start, the plain story shows: every photo with its caption, in order. Screen readers get that one too.
- Everything that works by touch works by mouse and by keyboard: arrows, Enter, Escape. Pulling a photo about is the exception, as it shows nothing that you would miss.

### The plain story

The same ride as one ordinary, still page. `/?polos` shows it. All of the above holds there too, with these differences:

- One section for each stop, in the colours of its scene. GOMBLANG and BYUR! are one, on `jungle`.
- The word goes from edge to edge, with a still of its round thing in each O. Dishes come out of the ride's photos, as in the scenes.
- Every photo is a flat print, leaning a little, with its caption under it.
- The scene's paper props stand in one row at the foot of the section, on the ground of the next.
- Nothing moves.
- Whoever gets it because RODA couldn't start reads that in one line, with "Coba lagi" beside it. Without JavaScript that line stays away, since trying again wouldn't help.
- Nobody waits without a way out: after 9 seconds the loading screen offers "Lihat fotonya dulu".

The colours, the word, what lies in its Os and the props of a section stand once, in `src/roda/sections.ts`. The ride and the plain story both read them there, so never write one of them into a scene or a style sheet.

### In search and in a chat

- The title starts with RODA and says what the page is: a photo story, by Vario, from Surabaya to Bandung. The description names the stops. Both have to read well when cut: about 60 characters for the title, 155 for the description.
- A shared link shows the word RODA over the road with paper props, never a ride photo, since chat apps crop those and the picture is in the public repository. The site's icon is the wheel on a yellow disc.
- Only `/` is for search engines. Every other page says `noindex`.

## The admin panel

`/admin` is where chahya keeps the photos, mostly on a phone. It's made of the same paper as RODA, but it is a tool, so it is calm.

| From RODA | How it looks in the panel |
|---|---|
| Colour | `cream` page, `paper` sheets, `ink` text. `yellow` is the menu and the mark on what still needs work, `red` is for deleting and for what went wrong. Other tones are mixes of these. One light theme |
| Type | Bowlby One for headings and scene words, Gabarito for the rest |
| Scenes | A scene's card, the head of its page, its tag and the ground behind an opened photo wear its colours from `sections.ts`. Nothing else does |
| Words | Set as on the site, with the round thing in each O |
| Photos | Flat prints with a white edge, square in a grid, straight |
| Paper | Corners of 4 px and soft shadows. Only what you tap is round |

- **Scenes come first.** Photos are grouped by scene, as visitors meet them, and by stop as the second choice.
- The main button of a page is `ink` with `yellow` text, and there is one.
- No props, no wheel that rolls, nothing that moves by itself. Motion only shows where something went.
- It says what the site will do with a photo: which scene shows it, whether it waits (**antre**), and why it can't be deleted.
- Photos, Words, Phones first and For everyone hold here too. It needs JavaScript.

## Before you call it done

- [ ] It passes the three rules at the top.
- [ ] Colours come from `theme.ts`.
- [ ] You looked at stills at all four sizes, also halfway through each move and while scrolling back.
- [ ] No photo is empty, late or cut through a face.
- [ ] It works with reduced motion, and with 64 MB of graphics memory.
- [ ] The plain story (`/?polos`) still tells the same.
- [ ] If you changed a rule, you changed it here.
