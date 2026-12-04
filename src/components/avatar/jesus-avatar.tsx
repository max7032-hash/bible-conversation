import type { MouthPose, SpeechStatus } from "./use-speech"
import type { ChatPhase } from "@/components/chat/use-chat"
import styles from "./avatar.module.css"

export function JesusAvatar({ phase, voice, mouth, hasReply, motion }: {
  phase: ChatPhase
  voice: SpeechStatus
  mouth: MouthPose
  hasReply: boolean
  motion: "system" | "on" | "off"
}) {
  const pose = phase !== "idle" ? "listening"
    : voice === "playing" ? "speaking"
      : hasReply && voice === "idle" ? "replying" : "resting"
  const status = phase === "research" ? "성경과 연구 자료 확인 중"
    : phase === "web" ? "웹에서 근거 확인 중"
      : voice === "playing" ? "음성으로 답변 중"
        : voice === "paused" ? "음성 일시정지"
          : voice === "loading" ? "음성 준비 중"
            : hasReply ? "답변이 도착했어요" : "대화할 준비가 되었어요"

  return (
    <div className={styles.viewport} data-pose={pose} data-motion={motion}>
      <div className={styles.frame}>
        <div className={styles.breath}>
          <div className={styles.gesture}>
            {/* The face layers share the portrait coordinates as the pose changes. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.portrait} src="/avatar/portrait.webp" width="768" height="960"
              alt="미소 짓는 예수님의 모습을 그린 2D 애니메이션 캐릭터" fetchPriority="high" />
            <div className={styles.mouth} data-mouth={pose === "speaking" && motion !== "off" ? mouth : "closed"} aria-hidden="true" />
            <span className={styles.eyes} aria-hidden="true" />
          </div>
        </div>
      </div>
      <div className={styles.shade} />
      <span className={styles.status} aria-hidden="true"><i />{status}</span>
    </div>
  )
}
