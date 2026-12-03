"use client";

import { Mic, Pause, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCopy } from "./providers";
import { Problem } from "./states";
import { Button } from "./ui/button";

export function VoiceRecorder({
  maxSeconds,
  audio,
  onChange,
  onStart,
}: {
  maxSeconds: number;
  audio: Blob | undefined;
  onChange: (audio?: Blob) => void;
  onStart?: () => void;
}) {
  const copy = useCopy();
  const recorder = useRef<MediaRecorder>();
  const context = useRef<AudioContext>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const animation = useRef(0);
  const startTime = useRef(0);
  const accumulated = useRef(0);
  const active = useRef(true);
  const [mode, setMode] = useState<"idle" | "recording" | "paused">("idle");
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      cancelAnimationFrame(animation.current);
      if (recorder.current?.state !== "inactive") recorder.current?.stop();
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
      if (context.current && context.current.state !== "closed") void context.current.close();
    };
  }, []);

  useEffect(() => {
    if (!audio) {
      setUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(audio);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [audio]);

  useEffect(() => {
    if (mode !== "recording") return;
    const timer = window.setInterval(() => {
      const elapsed = (accumulated.current + performance.now() - startTime.current) / 1000;
      setSeconds(Math.min(maxSeconds, Math.floor(elapsed)));
      if (elapsed >= maxSeconds && recorder.current?.state === "recording") recorder.current.stop();
    }, 100);
    return () => window.clearInterval(timer);
  }, [mode, maxSeconds]);

  async function start() {
    setStarting(true);
    setError("");
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error(
          copy(
            "Recording is unavailable here. You can type the note.",
            "यहाँ रिकॉर्डिंग उपलब्ध नहीं है। आप नोट लिख सकते हैं।",
            "इथे ध्वनिमुद्रण उपलब्ध नाही. तुम्ही नोंद टाइप करू शकता.",
          ),
        );
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const audioContext = new AudioContext();
      context.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      const draw = () => {
        const target = canvas.current;
        const brush = target?.getContext("2d");
        if (!target || !brush) return;
        analyser.getByteTimeDomainData(samples);
        brush.clearRect(0, 0, target.width, target.height);
        brush.beginPath();
        brush.lineWidth = 2;
        brush.strokeStyle = getComputedStyle(target).color;
        const recording = media.state === "recording";
        samples.forEach((sample, index) => {
          const x = (index / (samples.length - 1)) * target.width;
          const y = ((recording ? sample : 128) / 256) * target.height;
          if (index === 0) brush.moveTo(x, y);
          else brush.lineTo(x, y);
        });
        brush.stroke();
        animation.current = requestAnimationFrame(draw);
      };
      media.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      media.onstop = () => {
        media.stream.getTracks().forEach((track) => track.stop());
        cancelAnimationFrame(animation.current);
        if (audioContext.state !== "closed") void audioContext.close();
        if (!active.current) return;
        const blob = new Blob(chunks, { type: media.mimeType });
        setMode("idle");
        if (blob.size > 5 * 1024 * 1024)
          setError(
            copy(
              "This recording is over 5 MB.",
              "यह रिकॉर्डिंग 5 MB से बड़ी है।",
              "हे ध्वनिमुद्रण ५ MB पेक्षा मोठे आहे.",
            ),
          );
        else if (blob.size) onChange(blob);
      };
      recorder.current = media;
      accumulated.current = 0;
      startTime.current = performance.now();
      setSeconds(0);
      media.start();
      onStart?.();
      setMode("recording");
      draw();
    } catch (reason) {
      stream?.getTracks().forEach((track) => track.stop());
      if (context.current && context.current.state !== "closed") void context.current.close();
      setError((reason as Error).message);
    } finally {
      setStarting(false);
    }
  }

  function pauseOrResume() {
    if (mode === "recording") {
      accumulated.current += performance.now() - startTime.current;
      recorder.current?.pause();
      setMode("paused");
    } else {
      startTime.current = performance.now();
      recorder.current?.resume();
      setMode("recording");
    }
  }

  return (
    <div className="stack recorder">
      <canvas aria-hidden="true" ref={canvas} width={440} height={58} className="waveform" />
      <div className="timer" aria-label={copy("Elapsed time", "बीता समय", "झालेला वेळ")}>
        {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
      </div>
      {url && (
        <audio
          controls
          src={url}
          aria-label={copy("Recording playback", "रिकॉर्डिंग सुनें", "ध्वनिमुद्रण ऐका")}
        />
      )}
      <div className="row justify-center">
        {mode === "idle" && !audio && (
          <Button type="button" className="mic-button" disabled={starting} onClick={start}>
            <Mic size={24} />
            {copy("Record note", "नोट रिकॉर्ड करें", "ध्वनिमुद्रण करा")}
          </Button>
        )}
        {mode !== "idle" && (
          <>
            <Button type="button" variant="secondary" onClick={pauseOrResume}>
              {mode === "recording" ? <Pause size={18} /> : <Play size={18} />}
              {mode === "recording"
                ? copy("Pause", "रोकें", "थांबवा")
                : copy("Resume", "जारी रखें", "पुन्हा सुरू करा")}
            </Button>
            <Button type="button" onClick={() => recorder.current?.stop()}>
              <Square size={16} />
              {copy("Stop", "बंद करें", "पूर्ण करा")}
            </Button>
          </>
        )}
        {audio && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              onChange();
              setSeconds(0);
            }}
          >
            <RotateCcw size={17} />
            {copy("Redo", "फिर रिकॉर्ड करें", "पुन्हा करा")}
          </Button>
        )}
      </div>
      {error && <Problem message={error} />}
    </div>
  );
}
