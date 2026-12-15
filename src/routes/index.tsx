import { createFileRoute } from "@tanstack/react-router";

// The home of the game is the 3D world itself. It is mounted by GameShell for
// the whole session, so this route has nothing of its own to draw.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Veien til 2000 Elo – Goblin Chess" },
      { name: "description", content: "Et sjakkeventyr: slå monstrene, løs oppgavene og klatre nivå for nivå mot 2000." },
      { property: "og:title", content: "Veien til 2000 Elo – Goblin Chess" },
      { property: "og:description", content: "Et sjakkeventyr med Mike: monstre, turneringer og skole på veien mot 2000." },
    ],
  }),
  component: () => null,
});
