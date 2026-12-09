import type { TutorialDefinition } from "@/lib/tutorial";

export const playSessionTutorial: TutorialDefinition = {
  id: "play-session",
  title: "Live playback",
  description: "Run bingo night from the uploaded audio.",
  route: "/sessions/[id]/play",
  audience: "all",
  steps: [
    {
      id: "welcome",
      title: "Bingo night playback",
      body: "Clips play from the audio files uploaded for this session. Each clip starts at its saved start point.",
      placement: "center",
    },
    {
      id: "controls",
      title: "Playback controls",
      target: "playback-controls",
      placement: "top",
      body: "Play, pause, and advance clips. Turn on Auto next to crossfade into the following track when a clip ends.",
    },
    {
      id: "now-playing",
      title: "Now playing",
      target: "now-playing",
      placement: "bottom",
      body: "Shows the current track and clip range. Playback uses the latest saved team proposal.",
    },
  ],
};
