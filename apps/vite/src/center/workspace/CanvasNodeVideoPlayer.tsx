import { useCallback, useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { FiMaximize2, FiMinimize2, FiPause, FiPlay, FiVolume2, FiVolumeX } from "react-icons/fi";

function stopCanvasDrag(event: SyntheticEvent) {
  event.stopPropagation();
}

function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

const CONTROL_ICON_SIZE = 13;

export function CanvasNodeVideoPlayer({
  src,
  objectFit,
  onError,
  style,
}: {
  src: string;
  objectFit: "cover" | "contain";
  onError?: () => void;
  style?: CSSProperties;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const syncFromVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    setPlaying(!video.paused);
    setMuted(video.muted);
    setCurrentTime(video.currentTime);
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTimeUpdate = () => setCurrentTime(video.currentTime);
    const onDurationChange = () => setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    const onVolumeChange = () => setMuted(video.muted);

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("durationchange", onDurationChange);
    video.addEventListener("volumechange", onVolumeChange);
    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("durationchange", onDurationChange);
      video.removeEventListener("volumechange", onVolumeChange);
    };
  }, [src]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (video.paused) {
      void video.play().catch(() => {
        syncFromVideo();
      });
    } else {
      video.pause();
    }
  }, [syncFromVideo]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = !video.muted;
    setMuted(video.muted);
  }, []);

  const seekTo = useCallback((nextTime: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(nextTime)) {
      return;
    }
    const max = Number.isFinite(video.duration) ? video.duration : nextTime;
    video.currentTime = Math.min(Math.max(0, nextTime), max);
    setCurrentTime(video.currentTime);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    if (document.fullscreenElement === container) {
      void document.exitFullscreen();
      return;
    }
    void container.requestFullscreen().catch(() => undefined);
  }, []);

  const scrubMax = duration > 0 ? duration : 0;
  const scrubValue = scrubMax > 0 ? Math.min(currentTime, scrubMax) : 0;

  return (
    <div
      ref={containerRef}
      className="nodrag nopan"
      onPointerDown={stopCanvasDrag}
      onMouseDown={stopCanvasDrag}
      onDoubleClick={stopCanvasDrag}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        background: "rgba(2, 6, 23, 0.42)",
        ...style,
      }}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="metadata"
        draggable={false}
        onClick={togglePlay}
        onError={onError}
        onLoadedMetadata={syncFromVideo}
        onPointerDown={stopCanvasDrag}
        onMouseDown={stopCanvasDrag}
        onDoubleClick={stopCanvasDrag}
        style={{
          flex: "1 1 auto",
          width: "100%",
          minHeight: 0,
          objectFit,
          objectPosition: "center center",
          display: "block",
          background: "rgba(2, 6, 23, 0.2)",
        }}
      />
      <div
        className="nodrag nopan"
        onPointerDown={stopCanvasDrag}
        onMouseDown={stopCanvasDrag}
        onDoubleClick={stopCanvasDrag}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.35rem",
          padding: "0.28rem 0.38rem",
          background: "linear-gradient(180deg, rgba(15, 23, 42, 0.05) 0%, rgba(15, 23, 42, 0.88) 100%)",
          borderTop: "1px solid rgba(148, 163, 184, 0.14)",
          flex: "0 0 auto",
        }}
      >
        <button
          type="button"
          className="nodrag nopan"
          aria-label={playing ? "Pause" : "Play"}
          onClick={(event) => {
            stopCanvasDrag(event);
            togglePlay();
          }}
          onPointerDown={stopCanvasDrag}
          onMouseDown={stopCanvasDrag}
          style={controlButtonStyle}
        >
          {playing ? <FiPause size={CONTROL_ICON_SIZE} aria-hidden /> : <FiPlay size={CONTROL_ICON_SIZE} aria-hidden />}
        </button>
        <input
          type="range"
          className="nodrag nopan"
          aria-label="Seek"
          min={0}
          max={scrubMax || 1}
          step={0.05}
          value={scrubValue}
          disabled={scrubMax <= 0}
          onChange={(event) => {
            stopCanvasDrag(event);
            seekTo(Number(event.currentTarget.value));
          }}
          onPointerDown={stopCanvasDrag}
          onMouseDown={stopCanvasDrag}
          style={scrubStyle}
        />
        <span
          style={{
            color: "rgba(226, 232, 240, 0.82)",
            fontSize: "0.62rem",
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
            flex: "0 0 auto",
          }}
        >
          {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
        </span>
        <button
          type="button"
          className="nodrag nopan"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={(event) => {
            stopCanvasDrag(event);
            toggleMute();
          }}
          onPointerDown={stopCanvasDrag}
          onMouseDown={stopCanvasDrag}
          style={controlButtonStyle}
        >
          {muted ? <FiVolumeX size={CONTROL_ICON_SIZE} aria-hidden /> : <FiVolume2 size={CONTROL_ICON_SIZE} aria-hidden />}
        </button>
        <button
          type="button"
          className="nodrag nopan"
          aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          onClick={(event) => {
            stopCanvasDrag(event);
            toggleFullscreen();
          }}
          onPointerDown={stopCanvasDrag}
          onMouseDown={stopCanvasDrag}
          style={controlButtonStyle}
        >
          {isFullscreen ? (
            <FiMinimize2 size={CONTROL_ICON_SIZE} aria-hidden />
          ) : (
            <FiMaximize2 size={CONTROL_ICON_SIZE} aria-hidden />
          )}
        </button>
      </div>
    </div>
  );
}

const controlButtonStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "1.35rem",
  height: "1.35rem",
  padding: 0,
  border: "1px solid rgba(148, 163, 184, 0.2)",
  borderRadius: "0.32rem",
  background: "rgba(15, 23, 42, 0.55)",
  color: "rgba(226, 232, 240, 0.9)",
  cursor: "pointer",
  flex: "0 0 auto",
};

const scrubStyle: CSSProperties = {
  flex: "1 1 auto",
  minWidth: "2.5rem",
  height: "0.18rem",
  margin: 0,
  accentColor: "var(--workspace-accent-cyan, #22d3ee)",
  cursor: "pointer",
};
