import React, { useEffect, useRef, useState } from 'react';
import {
  ScanFace,
  X,
  CheckCircle2,
  AlertCircle,
  Camera,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { FaceDescriptor, FaceRecognitionService } from '../../services/faceRecognitionService';

interface FaceScanModalProps {
  isOpen: boolean;
  mode: 'enroll' | 'verify';
  onClose: () => void;
  onSuccess: () => void;
  onFallbackWebAuthn?: () => void;
}

export const FaceScanModal: React.FC<FaceScanModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  onFallbackWebAuthn,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const samplesRef = useRef<FaceDescriptor[]>([]);
  const matchStreakRef = useRef<number>(0);

  // Keep latest callbacks in refs so parent re-renders never restart the camera stream
  const onSuccessRef = useRef(onSuccess);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [status, setStatus] = useState<'starting' | 'scanning' | 'matched' | 'error'>('starting');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState(
    mode === 'enroll'
      ? 'Position your face inside the oval frame...'
      : 'Scanning your face to unlock AJ MoneyPro...'
  );
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  const stopCamera = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    samplesRef.current = [];
    matchStreakRef.current = 0;
    setStatus('starting');
    setProgress(0);
    setErrorDetail(null);
    setMessage(
      mode === 'enroll'
        ? 'Starting front camera for Face Unlock setup...'
        : 'Starting front camera for Face Unlock...'
    );

    const waitForVideoReady = (video: HTMLVideoElement): Promise<void> =>
      new Promise((resolve) => {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          resolve();
          return;
        }
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          video.removeEventListener('loadeddata', done);
          video.removeEventListener('canplay', done);
          resolve();
        };
        video.addEventListener('loadeddata', done);
        video.addEventListener('canplay', done);
        window.setTimeout(done, 1200);
      });

    const startScanner = async () => {
      if (!FaceRecognitionService.isCameraSupported()) {
        if (!cancelled) {
          setStatus('error');
          setErrorDetail('Camera access is not supported in this browser.');
        }
        return;
      }

      if (mode === 'verify' && !FaceRecognitionService.hasEnrolledTemplate()) {
        if (!cancelled) {
          setStatus('error');
          setErrorDetail('No enrolled face profile found. Please re-enroll Face Unlock in Settings.');
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'user' },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        await waitForVideoReady(video);
        try {
          await video.play();
        } catch {
          // Some browsers resolve playback automatically with autoPlay + muted
        }

        if (cancelled) return;
        setStatus('scanning');
        setMessage(
          mode === 'enroll'
            ? 'Hold steady and look at the camera...'
            : 'Looking for your face...'
        );

        const scanStartedAt = Date.now();
        const storedTemplate = mode === 'verify' ? FaceRecognitionService.getStoredTemplate() : null;

        const processNextFrame = async () => {
          if (cancelled) return;
          const v = videoRef.current;
          const c = canvasRef.current;

          if (!v || !c || v.readyState < 2 || v.videoWidth === 0) {
            timerRef.current = window.setTimeout(processNextFrame, 120);
            return;
          }

          const frameData = await FaceRecognitionService.extractFrameData(v, c);
          if (cancelled) return;

          if (!frameData) {
            timerRef.current = window.setTimeout(processNextFrame, 150);
            return;
          }

          const { centerDescriptor } = frameData;

          if (mode === 'enroll') {
            if (centerDescriptor.meanLuma < 20) {
              setMessage('Too dark — increase lighting on your face');
              timerRef.current = window.setTimeout(processNextFrame, 180);
              return;
            }
            if (centerDescriptor.stdLuma < 9) {
              setMessage('Center your face clearly inside the oval');
              timerRef.current = window.setTimeout(processNextFrame, 180);
              return;
            }

            samplesRef.current.push(centerDescriptor);
            const targetCount = 4;
            const pct = Math.min(100, Math.round((samplesRef.current.length / targetCount) * 100));
            setProgress(pct);
            setMessage(
              samplesRef.current.length < targetCount
                ? `Capturing face profile (${samplesRef.current.length}/${targetCount})...`
                : 'Face profile captured!'
            );

            if (samplesRef.current.length >= targetCount) {
              FaceRecognitionService.saveTemplate(samplesRef.current);
              stopCamera();
              setStatus('matched');
              setProgress(100);
              setMessage('Face Unlock enrolled successfully!');
              window.setTimeout(() => {
                if (!cancelled) onSuccessRef.current();
              }, 450);
              return;
            }

            timerRef.current = window.setTimeout(processNextFrame, 180);
            return;
          }

          if (storedTemplate) {
            const match = FaceRecognitionService.compareFrameWithTemplate(
              frameData,
              storedTemplate
            );

            if (match.strongMatch) {
              stopCamera();
              setStatus('matched');
              setProgress(100);
              setMessage('Face Verified!');
              window.setTimeout(() => {
                if (!cancelled) onSuccessRef.current();
              }, 260);
              return;
            }

            if (match.matched) {
              matchStreakRef.current += 1;
              setProgress(matchStreakRef.current >= 2 ? 100 : 75);
              setMessage('Face recognized — verifying...');
              if (matchStreakRef.current >= 2) {
                stopCamera();
                setStatus('matched');
                setProgress(100);
                setMessage('Face Verified!');
                window.setTimeout(() => {
                  if (!cancelled) onSuccessRef.current();
                }, 260);
                return;
              }
            } else {
              matchStreakRef.current = Math.max(0, matchStreakRef.current - 1);
              const confidencePct = Math.max(
                10,
                Math.min(62, Math.round(match.combinedScore * 75))
              );
              setProgress(confidencePct);
              setMessage(match.reason || 'Look straight at the camera inside the oval');

              if (Date.now() - scanStartedAt > 14000) {
                stopCamera();
                setStatus('error');
                setErrorDetail(
                  'Face could not be verified. Check your lighting and angle, try again, or unlock with your 4-digit PIN.'
                );
                return;
              }
            }
          }

          timerRef.current = window.setTimeout(processNextFrame, 150);
        };

        timerRef.current = window.setTimeout(processNextFrame, 120);
      } catch (err: unknown) {
        if (cancelled) return;
        stopCamera();
        setStatus('error');
        if (err instanceof Error) {
          if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            setErrorDetail(
              'Camera permission denied. Allow camera access in your browser/app settings to use Face Unlock.'
            );
          } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            setErrorDetail('No front camera found on this device.');
          } else {
            setErrorDetail(err.message || 'Unable to access camera for Face Unlock.');
          }
        } else {
          setErrorDetail('Unable to access camera for Face Unlock.');
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, mode, retrySeed]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/70 dark:bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
              <ScanFace className="w-4 h-4 accent-text" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {mode === 'enroll' ? 'Set Up Face Unlock' : 'Face Unlock Verification'}
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                100% On-Device Camera Scanner
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCloseRef.current();
            }}
            aria-label="Close Face Scanner"
            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="p-5 flex flex-col items-center space-y-4">
          <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-full overflow-hidden bg-slate-900 border-4 border-slate-200 dark:border-slate-800 shadow-inner flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover scale-x-[-1]"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Scanning Oval Guide Overlay */}
            <div
              className={`absolute inset-2 rounded-full border-2 transition-colors duration-300 pointer-events-none ${
                status === 'matched'
                  ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.65)]'
                  : status === 'error'
                  ? 'border-rose-500'
                  : 'border-white/75'
              }`}
            />

            {status === 'scanning' && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-full border-2 border-dashed border-emerald-400/70 animate-spin [animation-duration:6s]" />
              </div>
            )}

            {status === 'starting' && (
              <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-2">
                <Camera className="w-8 h-8 text-emerald-400 animate-pulse" />
                <span className="text-xs font-semibold">Starting Camera...</span>
              </div>
            )}

            {status === 'matched' && (
              <div className="absolute inset-0 bg-emerald-950/70 flex flex-col items-center justify-center text-white gap-2 animate-in fade-in">
                <CheckCircle2 className="w-12 h-12 text-emerald-400" />
                <span className="text-xs font-bold">
                  {mode === 'enroll' ? 'Face Saved' : 'Unlocked'}
                </span>
              </div>
            )}
          </div>

          {/* Progress Bar */}
          <div className="w-full space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  status === 'matched'
                    ? 'bg-emerald-500'
                    : status === 'error'
                    ? 'bg-rose-500'
                    : 'accent-bg'
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs font-semibold text-center text-slate-700 dark:text-slate-200">
              {errorDetail ? 'Face Scan Paused' : message}
            </p>
          </div>

          {errorDetail && (
            <div className="w-full p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorDetail}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="w-full flex flex-wrap items-center gap-2 pt-1">
            {status === 'error' && (
              <button
                type="button"
                onClick={() => setRetrySeed((s) => s + 1)}
                className="flex-1 min-w-[100px] py-2.5 px-3 rounded-xl accent-bg text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>Try Again</span>
              </button>
            )}

            {onFallbackWebAuthn && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onCloseRef.current();
                  onFallbackWebAuthn();
                }}
                className="flex-1 min-w-[120px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition whitespace-nowrap"
              >
                Device Prompt
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopCamera();
                onCloseRef.current();
              }}
              className="flex-1 min-w-[90px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition whitespace-nowrap"
            >
              Cancel
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Face data stays strictly on your device in local storage</span>
          </div>
        </div>
      </div>
    </div>
  );
};
