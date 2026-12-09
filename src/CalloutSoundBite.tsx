import { useEffect, useMemo, useRef, useState } from 'react'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import GraphicEqIcon from '@mui/icons-material/GraphicEq'
import Tooltip from '@mui/material/Tooltip'
import './CalloutSoundBite.css'

export type CalloutAudio = {
  url: string
  name: string
}

const WAVE_BAR_COUNT = 28
const TILE_WAVE_BAR_COUNT = 9

/** Only one sound bite plays at a time across the panel and the bubble. */
let playingAudio: HTMLAudioElement | null = null

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const whole = Math.round(sec)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** Stable pseudo-waveform per file name, so each sound bite looks distinct without decoding audio. */
function waveHeights(seedText: string, count: number): number[] {
  let seed = 0
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0
  return Array.from({ length: count }, (_, i) => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const envelope = Math.sin((Math.PI * (i + 0.5)) / count) * 0.55 + 0.45
    return Math.round((0.25 + (seed / 4294967296) * 0.75) * envelope * 100)
  })
}

type CalloutSoundBiteProps = {
  audio: CalloutAudio
  /** `tile`: square thumbnail in the callouts panel; `bubble`: waveform bar in the callout on the video. */
  variant: 'panel' | 'bubble' | 'tile'
  /** Panel only: shows a delete button on hover. */
  onRemove?: () => void
  removeLabel?: string
}

export function CalloutSoundBite({ audio, variant, onRemove, removeLabel }: CalloutSoundBiteProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [current, setCurrent] = useState(0)
  const barCount = variant === 'tile' ? TILE_WAVE_BAR_COUNT : WAVE_BAR_COUNT
  const heights = useMemo(() => waveHeights(audio.name, barCount), [audio.name, barCount])

  useEffect(() => {
    const el = audioRef.current
    return () => {
      if (el && playingAudio === el) playingAudio = null
      el?.pause()
    }
  }, [audio.url])

  const togglePlay = () => {
    const el = audioRef.current
    if (!el) return
    if (el.paused) {
      if (playingAudio && playingAudio !== el) playingAudio.pause()
      playingAudio = el
      void el.play()
    } else {
      el.pause()
    }
  }

  const progress = duration > 0 ? current / duration : 0

  return (
    <div className={`callout-sound-bite callout-sound-bite--${variant}` + (playing ? ' callout-sound-bite--playing' : '')}>
      <audio
        ref={audioRef}
        src={audio.url}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={(e) => {
          setPlaying(false)
          e.currentTarget.currentTime = 0
          setCurrent(0)
        }}
      />
      <button
        type="button"
        className="callout-sound-bite__play"
        aria-label={`${playing ? 'Pause' : 'Play'} sound bite ${audio.name}`}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          togglePlay()
        }}
      >
        {playing ? <PauseRoundedIcon fontSize="inherit" /> : <PlayArrowRoundedIcon fontSize="inherit" />}
      </button>
      <span className="callout-sound-bite__wave" aria-hidden>
        {heights.map((h, i) => (
          <span
            key={i}
            className={
              'callout-sound-bite__bar' + ((i + 0.5) / barCount <= progress ? ' callout-sound-bite__bar--played' : '')
            }
            style={{ height: `${h}%` }}
          />
        ))}
      </span>
      <span className="callout-sound-bite__time">
        {playing || current > 0 ? formatClock(current) : formatClock(duration)}
      </span>
      {variant === 'panel' ? (
        <GraphicEqIcon className="callout-sound-bite__kind" fontSize="inherit" aria-label="Sound bite" />
      ) : null}
      {onRemove ? (
        <Tooltip title="Remove sound bite" placement="top" disableInteractive>
          <button
            type="button"
            className="callout-sound-bite__remove"
            aria-label={removeLabel ?? `Remove sound bite ${audio.name}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation()
              const editor = e.currentTarget.closest('.callout-rte')?.querySelector('.callout-rte__editor')
              if (editor instanceof HTMLElement) editor.focus()
              onRemove()
            }}
          >
            <DeleteOutlineRoundedIcon fontSize="inherit" aria-hidden />
          </button>
        </Tooltip>
      ) : null}
    </div>
  )
}
