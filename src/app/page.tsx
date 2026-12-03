import { ChatScreen } from "@/components/chat/chat-screen"
import { getConfig } from "@/server/config"

export const dynamic = "force-dynamic"

export default function Home() {
  const config = getConfig()
  return <ChatScreen demo={config.demo} />
}
