# PolishArena — B1 lessons and multiplayer games

The home page opens the B1 lesson player. It includes 62 units, listening audio in two tempos, flashcards, practice questions and Polish-to-English vocabulary games. Use **Battle Zone** in the header to play against another player, or **Games** to open the original PolishArena game launcher.

## Run locally

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. For a production build, run `npm run build` and `npm start`.

| Route | What to use it for |
|---|---|
| `/` | B1 lesson player and six-month study plan |
| `/games` | Original Arena games: flashcards, multiple choice, typing, diacritics, sentences and Battle Zone |
| `/battle-zone` | Timed battles against the computer or another player |
| `/dashboard` | Arena learning progress |

The B1 lessons do not need an account or a separate lesson server. Their audio and game data are served from `public/b1/`. B1 progress and custom words remain in browser storage for the address where you study; moving from a different host or port does not transfer that progress.

## Multiplayer

Battle Zone uses the existing Supabase setup. Provide `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in your local environment or deployment settings for online room creation and joining. Without that configuration, **vs Player** offers local two-player play. Do not commit credentials or local environment files.

The imported study material includes original handouts, answer keys, transcripts and generated audio. It does not include textbook PDFs or copies of official exam PDFs. The study guide uses textbook page references, and the exam guide links to the official files.
