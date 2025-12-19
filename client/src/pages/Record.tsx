import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo } from "framer-motion";
import { ChevronUp } from "lucide-react";

type RecordingState = "idle" | "recording" | "uploading" | "transcribing" | "processing";

export default function Record() {
  const [, setLocation] = useLocation();
  const [state, setState] = useState<RecordingState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startTimeRef = useRef<number>(0);

  const uploadMutation = trpc.recording.upload.useMutation();
  const transcribeMutation = trpc.recording.transcribe.useMutation();
  const processMutation = trpc.recording.process.useMutation();

  // Drag interaction
  const y = useMotionValue(0);
  const buttonScale = useTransform(y, [-100, 0], [1.1, 1]);
  const buttonGlow = useTransform(y, [-100, 0], [1, 0]);

  const formatTime = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }, []);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      try { audioContextRef.current.close(); } catch {}
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startRecording = async () => {
    try {
      cleanup();
      chunksRef.current = [];
      setDuration(0);
      setAudioLevel(0);
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { 
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
        } 
      });
      
      streamRef.current = stream;
      
      // Audio analysis for visualization
      audioContextRef.current = new AudioContext();
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;
      
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      
      const updateLevel = () => {
        if (!analyserRef.current || state !== "recording") {
          return;
        }
        analyserRef.current.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(Math.min(avg / 128, 1));
        animationRef.current = requestAnimationFrame(updateLevel);
      };

      // Use webm format which is widely supported
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") 
        ? "audio/webm;codecs=opus" 
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        const finalDuration = Math.floor((Date.now() - startTimeRef.current) / 1000);
        
        cleanup();
        
        const blob = new Blob(chunksRef.current, { type: mimeType.split(";")[0] });
        
        if (blob.size > 0 && finalDuration >= 2) {
          await processAudio(blob, mimeType.split(";")[0], finalDuration);
        } else {
          toast.error("録音が短すぎます（2秒以上録音してください）");
          setState("idle");
          setAudioLevel(0);
          setDuration(0);
        }
      };
      
      mediaRecorder.start(500);
      setState("recording");
      startTimeRef.current = Date.now();
      
      // Start audio level animation
      animationRef.current = requestAnimationFrame(updateLevel);
      
      // Timer for display
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setDuration(elapsed);
      }, 1000);
      
    } catch (error) {
      console.error("Failed to start recording:", error);
      toast.error("マイクへのアクセスが拒否されました");
      cleanup();
    }
  };

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setState("uploading");
    }
  }, []);

  const processAudio = async (blob: Blob, mimeType: string, recordedDuration: number) => {
    try {
      if (blob.size > 16 * 1024 * 1024) {
        toast.error("録音が長すぎます（16MB以下にしてください）");
        setState("idle");
        return;
      }
      
      if (blob.size < 5000) {
        toast.error("録音データが不十分です。もう一度お試しください。");
        setState("idle");
        return;
      }

      const arrayBuffer = await blob.arrayBuffer();
      const base64 = btoa(
        new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), "")
      );

      setState("uploading");
      const recording = await uploadMutation.mutateAsync({
        audioBase64: base64,
        mimeType,
        duration: recordedDuration,
      });

      setState("transcribing");
      await transcribeMutation.mutateAsync({ recordingId: recording.id });

      setState("processing");
      const result = await processMutation.mutateAsync({ recordingId: recording.id });

      toast.success(`${result.taskCount}件のタスク候補を生成しました`);
      setLocation("/confirm");
    } catch (error: unknown) {
      console.error("Failed to process audio:", error);
      const errorMessage = error instanceof Error ? error.message : "不明なエラー";
      toast.error(`処理に失敗しました: ${errorMessage}`);
      setState("idle");
      setAudioLevel(0);
      setDuration(0);
    }
  };

  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y < -80 && state === "idle") {
      startRecording();
    }
  };

  const handleTap = () => {
    if (state === "idle") {
      startRecording();
    } else if (state === "recording") {
      stopRecording();
    }
  };

  const isProcessing = ["uploading", "transcribing", "processing"].includes(state);

  const getStatusText = () => {
    switch (state) {
      case "uploading": return "アップロード中...";
      case "transcribing": return "文字起こし中...";
      case "processing": return "タスク生成中...";
      default: return "";
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden">
      {/* Base gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a1a1f] via-[#0d2428] to-[#061215]" />
      
      {/* Animated orbs - always moving smoothly */}
      <motion.div
        className="absolute top-1/2 left-1/2 w-[800px] h-[800px] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(45,212,191,0.35) 0%, rgba(20,184,166,0.15) 30%, transparent 60%)",
          filter: "blur(100px)",
          x: "-50%",
          y: "-50%",
        }}
        animate={{
          scale: state === "recording" ? [1, 1 + audioLevel * 0.4, 1] : [1, 1.1, 0.95, 1.05, 1],
          x: ["-50%", "calc(-50% + 40px)", "calc(-50% - 30px)", "calc(-50% + 20px)", "-50%"],
          y: ["-50%", "calc(-50% - 30px)", "calc(-50% + 40px)", "calc(-50% - 15px)", "-50%"],
        }}
        transition={{
          duration: state === "recording" ? 0.3 : 20,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      
      <motion.div
        className="absolute -top-32 -right-32 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(94,234,212,0.3) 0%, rgba(45,212,191,0.12) 40%, transparent 60%)",
          filter: "blur(80px)",
        }}
        animate={{
          x: state === "recording" ? [0, audioLevel * 60, -audioLevel * 30, 0] : [0, -80, 60, -40, 0],
          y: state === "recording" ? [0, audioLevel * 40, -audioLevel * 60, 0] : [0, 100, -60, 80, 0],
          scale: state === "recording" ? [1, 1 + audioLevel * 0.35, 1] : [1, 1.15, 0.9, 1.08, 1],
        }}
        transition={{
          duration: state === "recording" ? 0.25 : 15,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      
      <motion.div
        className="absolute -bottom-32 -left-32 w-[700px] h-[700px] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(20,184,166,0.25) 0%, rgba(13,148,136,0.1) 40%, transparent 60%)",
          filter: "blur(90px)",
        }}
        animate={{
          x: state === "recording" ? [0, -audioLevel * 80, audioLevel * 50, 0] : [0, 100, -70, 50, 0],
          y: state === "recording" ? [0, -audioLevel * 60, audioLevel * 80, 0] : [0, -80, 60, -30, 0],
          scale: state === "recording" ? [1, 1 + audioLevel * 0.45, 1] : [1, 0.9, 1.12, 0.95, 1],
        }}
        transition={{
          duration: state === "recording" ? 0.28 : 25,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      
      <motion.div
        className="absolute top-1/3 left-1/4 w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(153,246,228,0.2) 0%, rgba(94,234,212,0.08) 40%, transparent 60%)",
          filter: "blur(60px)",
        }}
        animate={{
          x: state === "recording" ? [0, audioLevel * 100, -audioLevel * 60, 0] : [0, 120, -100, 60, 0],
          y: state === "recording" ? [0, -audioLevel * 80, audioLevel * 100, 0] : [0, -60, 100, -40, 0],
          scale: state === "recording" ? [1, 1 + audioLevel * 0.5, 1] : [1, 1.25, 0.8, 1.1, 1],
        }}
        transition={{
          duration: state === "recording" ? 0.2 : 12,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      
      <motion.div
        className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, rgba(45,212,191,0.18) 0%, rgba(20,184,166,0.06) 40%, transparent 60%)",
          filter: "blur(70px)",
        }}
        animate={{
          x: state === "recording" ? [0, -audioLevel * 50, audioLevel * 70, 0] : [0, -60, 80, -40, 0],
          y: state === "recording" ? [0, audioLevel * 60, -audioLevel * 40, 0] : [0, 50, -70, 30, 0],
          scale: state === "recording" ? [1, 1 + audioLevel * 0.3, 1] : [1, 1.08, 0.92, 1.04, 1],
        }}
        transition={{
          duration: state === "recording" ? 0.22 : 18,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Content layer */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full w-full">
        
        {/* Status text at top */}
        <div className="absolute top-32 flex flex-col items-center">
          <AnimatePresence mode="wait">
            {state === "recording" && (
              <motion.div
                key="recording-info"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex flex-col items-center"
              >
                <div className="flex items-center gap-2 mb-3">
                  <motion.div
                    animate={{ opacity: [1, 0.3, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                    className="w-3 h-3 rounded-full bg-red-500"
                  />
                  <span className="text-base text-red-400 font-medium">録音中</span>
                </div>
                <span className="text-5xl font-light tracking-wider text-white/90 tabular-nums">
                  {formatTime(duration)}
                </span>
              </motion.div>
            )}
            
            {isProcessing && (
              <motion.div
                key="processing-info"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex flex-col items-center"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full mb-4"
                />
                <span className="text-base text-white/70">
                  {getStatusText()}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Main button area */}
        <div className="flex flex-col items-center">
          {/* Swipe hint arrow */}
          <AnimatePresence>
            {state === "idle" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mb-6"
              >
                <motion.div
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                >
                  <ChevronUp className="w-7 h-7 text-white/30" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* Main record button with transparent logo */}
          <motion.button
            drag={state === "idle" ? "y" : false}
            dragConstraints={{ top: -150, bottom: 0 }}
            dragElastic={0.3}
            onDragEnd={handleDragEnd}
            onClick={handleTap}
            style={{ scale: buttonScale }}
            whileTap={{ scale: 0.95 }}
            disabled={isProcessing}
            className="relative w-28 h-28 md:w-36 md:h-36 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed touch-none"
          >
            {/* Soft glow behind logo */}
            <motion.div
              className="absolute inset-0 rounded-full"
              style={{
                background: "radial-gradient(circle, rgba(45,212,191,0.4) 0%, rgba(45,212,191,0.1) 50%, transparent 70%)",
                filter: "blur(20px)",
              }}
              animate={{
                scale: state === "recording" ? [1, 1.2 + audioLevel * 0.3, 1] : [1, 1.1, 1],
                opacity: state === "recording" ? [0.6, 0.9, 0.6] : [0.5, 0.7, 0.5],
              }}
              transition={{
                duration: state === "recording" ? 0.3 : 3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            
            {/* Drag glow effect */}
            <motion.div
              className="absolute inset-0 rounded-full"
              style={{
                background: "radial-gradient(circle, rgba(94,234,212,0.5) 0%, transparent 60%)",
                opacity: buttonGlow,
                filter: "blur(25px)",
              }}
            />
            
            {/* Recording pulse rings */}
            {state === "recording" && (
              <>
                <motion.div
                  className="absolute inset-0 rounded-full border border-teal-400/30"
                  animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                <motion.div
                  className="absolute inset-0 rounded-full border border-teal-400/20"
                  animate={{ scale: [1, 1.8], opacity: [0.3, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, delay: 0.3 }}
                />
              </>
            )}
            
            {/* Transparent Logo - scales with audio level */}
            <motion.img 
              src="/actory-logo-transparent.png" 
              alt="Record" 
              className="relative w-20 h-20 md:w-24 md:h-24 object-contain drop-shadow-[0_0_30px_rgba(45,212,191,0.5)]"
              animate={{
                scale: state === "recording" ? 1 + audioLevel * 0.15 : 1,
                opacity: state === "recording" ? 0.9 + audioLevel * 0.1 : 1,
              }}
              transition={{
                scale: { duration: 0.1, ease: "easeOut" },
                opacity: { duration: 0.1 },
              }}
            />
          </motion.button>
          
          {/* Instruction text below button */}
          <AnimatePresence mode="wait">
            {state === "idle" && (
              <motion.p
                key="idle-text"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-6 text-white/40 text-sm"
              >
                タップまたは上スワイプで録音
              </motion.p>
            )}
            {state === "recording" && (
              <motion.p
                key="recording-text"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-6 text-white/40 text-sm"
              >
                タップして停止
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
