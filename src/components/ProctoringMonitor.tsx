import { useEffect, useRef, useState, useCallback } from 'react';

interface ProctoringMonitorProps {
  examId: string;
  studentId: string;
  studentName: string;
  onViolation: (type: string, notes: string) => void;
}

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/model';

export function ProctoringMonitor({ examId, studentId, studentName, onViolation }: ProctoringMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<number | null>(null);
  const faceApiRef = useRef<any>(null);

  const [status, setStatus] = useState<'idle' | 'loading' | 'active' | 'denied'>('idle');
  const [alert, setAlert] = useState<{ msg: string; color: string } | null>(null);
  const [flagCount, setFlagCount] = useState(0);
  const [gazeStatus, setGazeStatus] = useState('—');
  const [faceStatus, setFaceStatus] = useState('—');
  const [log, setLog] = useState<{ msg: string; color: string; time: string }[]>([]);

  const alertTimers = useRef<Record<string, number>>({});
  const gazeFrames = useRef(0);
  const noFaceFrames = useRef(0);

  const now = () => new Date().toTimeString().slice(0, 8);

  const addViolation = useCallback((type: string, color: string) => {
    const lastKey = type;
    const lastTime = alertTimers.current[lastKey] ?? 0;
    if (Date.now() - lastTime < 6000) return;
    alertTimers.current[lastKey] = Date.now();

    setFlagCount(c => c + 1);
    setAlert({ msg: type, color });
    setLog(prev => [{ msg: type, color, time: now() }, ...prev].slice(0, 20));
    onViolation(type, type);

    setTimeout(() => setAlert(null), 3500);
  }, [onViolation]);

  // Tab switch detection
  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) addViolation('Tab switch / focus lost', '#3b82f6');
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [addViolation]);

  const estimateGaze = (landmarks: any): string => {
    const pts = landmarks.positions;
    if (!pts || pts.length < 68) return 'Center';
    const nose = pts[30];
    const leftEdge = pts[0];
    const rightEdge = pts[16];
    const faceW = rightEdge.x - leftEdge.x;
    if (faceW < 1) return 'Center';
    const nosePosX = (nose.x - leftEdge.x) / faceW;
    const nosePosY = (nose.y - pts[27].y) / Math.max(pts[8].y - pts[27].y, 1);

    if (nosePosX < 0.37) return 'Looking right';
    if (nosePosX > 0.63) return 'Looking left';
    if (nosePosY < 0.35) return 'Looking up';
    if (nosePosY > 0.72) return 'Looking down';
    return 'Center';
  };

  const drawMesh = useCallback((landmarks: any, vw: number, vh: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pts = landmarks.positions;
    const cw = canvas.width;
    const ch = canvas.height;
    const scaleX = cw / vw;
    const scaleY = ch / vh;

    const tx = (x: number) => cw - x * scaleX;
    const ty = (y: number) => y * scaleY;

    ctx.clearRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(74,222,128,0.75)';
    ctx.lineWidth = 1;

    const groups = [
      [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],
      [17,18,19,20,21],[22,23,24,25,26],
      [36,37,38,39,40,41,36],[42,43,44,45,46,47,42],
      [27,28,29,30],[31,32,33,34,35],
      [48,49,50,51,52,53,54,55,56,57,58,59,48],
      [60,61,62,63,64,65,66,67,60],
    ];

    groups.forEach(grp => {
      ctx.beginPath();
      grp.forEach((i, idx) => {
        if (!pts[i]) return;
        idx === 0 ? ctx.moveTo(tx(pts[i].x), ty(pts[i].y)) : ctx.lineTo(tx(pts[i].x), ty(pts[i].y));
      });
      ctx.stroke();
    });

    ctx.fillStyle = 'rgba(74,222,128,0.9)';
    pts.forEach((p: any) => {
      ctx.beginPath();
      ctx.arc(tx(p.x), ty(p.y), 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }, []);

  const detect = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const faceapi = faceApiRef.current;
    if (!video || !canvas || !faceapi || video.readyState < 2) {
      loopRef.current = requestAnimationFrame(detect);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    try {
      const det = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.4 }))
        .withFaceLandmarks(true);

      if (!det) {
        noFaceFrames.current++;
        setFaceStatus('None');
        setGazeStatus('—');
        ctx.fillStyle = 'rgba(239,68,68,0.12)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // FIX BUG 2 (part 2): lowered threshold from 10 → 5 frames for faster no-face detection
        if (noFaceFrames.current >= 5) {
          addViolation('No face detected', '#ef4444');
          noFaceFrames.current = 0;
        }
      } else {
        noFaceFrames.current = 0;
        setFaceStatus('OK');

        drawMesh(det.landmarks, video.videoWidth, video.videoHeight);

        const gaze = estimateGaze(det.landmarks);
        setGazeStatus(gaze);

        if (gaze !== 'Center') {
          gazeFrames.current++;
          ctx.fillStyle = 'rgba(245,158,11,0.12)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 3;
          ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
        } else {
          gazeFrames.current = 0;
        }

        // FIX BUG 2: lowered threshold from 12 → 6 frames for faster gaze violation detection
        if (gazeFrames.current >= 6) {
          addViolation(`Eyes ${gaze.toLowerCase()}`, '#f59e0b');
          gazeFrames.current = 0;
        }
      }
    } catch (e) {
      // FIX BUG 3: no longer silently swallowing errors
      console.error('Face detection error:', e);
    }

    loopRef.current = requestAnimationFrame(detect);
  }, [addViolation, drawMesh]);

  // FIX BUG 1: startCamera now loads script + models FIRST, then starts camera + loop
  const startCamera = async () => {
    setStatus('loading');
    try {
      // Step 1: Load face-api script and models before anything else
      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector('script[src*="face-api"]');
        if (existing && (window as any).faceapi) {
          faceApiRef.current = (window as any).faceapi;
          resolve();
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/dist/face-api.js';
        script.onload = async () => {
          const faceapi = (window as any).faceapi;
          faceApiRef.current = faceapi;
          try {
            await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
            await faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL);
            resolve();
          } catch (e) {
            // FIX BUG 3: model load errors are now logged and surfaced
            console.error('Model load failed:', e);
            reject(e);
          }
        };
        script.onerror = (e) => {
          console.error('face-api script failed to load:', e);
          reject(e);
        };
        document.head.appendChild(script);
      });

      // Step 2: Start camera AFTER models are ready
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Step 3: Start detection loop only after both models AND camera are ready
      setStatus('active');
      loopRef.current = requestAnimationFrame(detect);
    } catch (e) {
      console.error('Camera/model startup failed:', e);
      setStatus('denied');
    }
  };

  useEffect(() => {
    return () => {
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  const colorLabel: Record<string, string> = {
    '#ef4444': 'text-red-600',
    '#f59e0b': 'text-amber-600',
    '#3b82f6': 'text-blue-600',
  };

  return (
    <div className="flex flex-col gap-0 rounded-xl border border-border overflow-hidden bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/40">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${status === 'active' ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}
          />
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            AI Proctor
          </span>
        </div>
        <span className="text-xs text-muted-foreground">{flagCount} flag{flagCount !== 1 ? 's' : ''}</span>
      </div>

      {/* Camera area */}
      <div className="relative bg-black aspect-[4/3] w-full overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }}
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ transform: 'scaleX(-1)' }}
        />

        {/* No face overlay */}
        {status === 'active' && faceStatus === 'None' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
              <line x1="3" y1="3" x2="21" y2="21" stroke="#ef4444" strokeWidth={2} />
            </svg>
            <span className="text-red-400 text-xs font-semibold">No face detected</span>
          </div>
        )}

        {/* Idle state */}
        {status === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80">
            <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
              <path d="M15 10l4.553-2.276A1 1 0 0121 8.723v6.554a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
            </svg>
            <button
              onClick={startCamera}
              className="px-4 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 transition"
            >
              Enable Camera
            </button>
          </div>
        )}

        {/* Loading */}
        {status === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-gray-400">Loading AI models...</span>
          </div>
        )}

        {/* Denied */}
        {status === 'denied' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 px-4 text-center">
            <span className="text-red-400 text-xs font-semibold">Camera access denied</span>
            <span className="text-gray-500 text-xs">Allow camera in browser settings</span>
          </div>
        )}

        {/* Alert overlay */}
        {alert && (
          <div
            className="absolute bottom-0 left-0 right-0 px-3 py-1.5 text-xs font-semibold text-white flex items-center gap-2"
            style={{ background: alert.color + 'ee' }}
          >
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            {alert.msg}
          </div>
        )}
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-3 divide-x divide-border border-t border-border">
        {[
          { label: 'Face', value: faceStatus },
          { label: 'Gaze', value: gazeStatus === 'Center' ? 'OK' : gazeStatus },
          { label: 'Flags', value: String(flagCount) },
        ].map(m => (
          <div key={m.label} className="py-2 px-2 text-center">
            <div className={`text-sm font-semibold ${m.label === 'Flags' && flagCount > 0 ? 'text-destructive' : 'text-foreground'}`}>
              {m.value}
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">{m.label}</div>
          </div>
        ))}
      </div>

      {/* Violation log */}
      <div className="border-t border-border px-3 py-2 max-h-28 overflow-y-auto">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Violation log</p>
        {log.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">No violations recorded.</p>
        ) : (
          <div className="space-y-0.5">
            {log.map((l, i) => (
              <div key={i} className="flex items-center gap-1.5 text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: l.color }} />
                <span className={`flex-1 ${colorLabel[l.color] ?? 'text-foreground'}`}>{l.msg}</span>
                <span className="text-muted-foreground text-[10px] shrink-0">{l.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}