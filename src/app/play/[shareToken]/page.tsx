import { PlaybackControls } from "@/components/PlaybackControls";

type PageProps = { params: Promise<{ shareToken: string }> };

export default async function PublicPlaybackPage({ params }: PageProps) {
  const { shareToken } = await params;
  return <PlaybackControls publicShareToken={shareToken} />;
}
