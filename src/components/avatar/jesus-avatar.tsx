import type { MouthPose, SpeechStatus } from "./use-speech"
import type { ChatPhase } from "@/components/chat/use-chat"
import styles from "./avatar.module.css"

export function JesusAvatar({ phase, voice, mouth, reduced }: {
  phase: ChatPhase
  voice: SpeechStatus
  mouth: MouthPose
  reduced: boolean
}) {
  const pose = phase !== "idle" ? "listening" : voice === "playing" ? "speaking" : "resting"
  const status = phase === "research" ? "성경과 연구 자료 확인 중"
    : phase === "web" ? "웹에서 근거 확인 중"
      : voice === "playing" ? "음성으로 답변 중"
        : voice === "paused" ? "음성 일시정지"
          : voice === "loading" ? "음성 준비 중"
            : "대화할 준비가 되었어요"

  return (
    <div className={styles.viewport} data-pose={pose} data-reduce={reduced}>
      <div className={styles.frame}>
        {/* The overlay uses the same normalized canvas as the portrait. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.portrait} src="/avatar/portrait.webp" width="768" height="960"
          alt="따뜻한 빛을 받은 예수님의 모습을 표현한 아바타" fetchPriority="high" />
        <div className={styles.mouth} data-mouth={mouth} aria-hidden="true" />
        <span className={styles.lidLeft} aria-hidden="true" />
        <span className={styles.lidRight} aria-hidden="true" />
      </div>
      <div className={styles.shade} />
      <span className={styles.status} aria-hidden="true"><i />{status}</span>
    </div>
  )
}
