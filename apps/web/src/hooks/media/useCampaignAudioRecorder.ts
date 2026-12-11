import { useEffect, useRef, useState } from 'react';
import { crmToast } from '@/hooks/useToast';

export function useCampaignAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const generation = useRef(0);
  const pendingChunks = useRef<Blob[]>([]);
  const release = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };
  const cancel = () => {
    generation.current++;
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder?.state === 'recording') recorder.stop();
    release();
    setIsStarting(false);
    setIsRecording(false);
    setSeconds(0);
  };
  useEffect(
    () => () => {
      generation.current++;
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      release();
    },
    [],
  );
  const start = async () => {
    if (recorderRef.current || isStarting) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      crmToast.error(
        'Este navegador no permite grabar audio. Puedes adjuntar un archivo de audio.',
      );
      return;
    }
    const request = ++generation.current;
    setIsStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== generation.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(
        (type) => MediaRecorder.isTypeSupported(type),
      );
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size) chunks.push(event.data);
      });
      recorder.addEventListener('error', () => {
        if (request === generation.current) {
          cancel();
          crmToast.error('No se pudo grabar el audio. Inténtalo de nuevo.');
        }
      });
      pendingChunks.current = chunks;
      recorder.start(250);
      const startedAt = Date.now();
      setSeconds(0);
      setIsRecording(true);
      timerRef.current = setInterval(
        () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
        250,
      );
    } catch (error) {
      if (request === generation.current) {
        release();
        recorderRef.current = null;
        crmToast.error(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Permite el acceso al micrófono para grabar, o adjunta un archivo de audio.'
            : 'No se pudo acceder al micrófono. Revisa que esté disponible.',
        );
      }
    } finally {
      if (request === generation.current) setIsStarting(false);
    }
  };
  const stop = async (): Promise<File | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'recording') return null;
    const request = generation.current;
    const chunks = pendingChunks.current;
    return new Promise((resolve) => {
      recorder.addEventListener(
        'stop',
        () => {
          release();
          recorderRef.current = null;
          if (request !== generation.current) {
            resolve(null);
            return;
          }
          setIsRecording(false);
          const type = (recorder.mimeType || chunks[0]?.type || 'audio/webm').split(';')[0];
          const blob = new Blob(chunks, { type });
          const extension = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'webm';
          resolve(
            blob.size ? new File([blob], `audio_${Date.now()}.${extension}`, { type }) : null,
          );
        },
        { once: true },
      );
      recorder.stop();
    });
  };
  return { start, stop, cancel, isRecording, isStarting, seconds };
}
