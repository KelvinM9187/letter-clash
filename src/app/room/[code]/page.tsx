import { RoomScreen } from "@/components/screens/RoomScreen";

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <RoomScreen code={decodeURIComponent(code).toUpperCase()} />;
}
