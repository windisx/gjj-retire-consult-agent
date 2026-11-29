import { useCallback, useEffect, useState } from 'react';

type Status = 'idle' | 'speaking' | 'paused';

let activeReset: (() => void) | null = null;

export function stopAllSpeech() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  activeReset?.();
  activeReset = null;
}

export default function TtsButton({ text }: { text: string }) {
  const [status, setStatus] = useState<Status>('idle');
  const reset = useCallback(() => setStatus('idle'), []);

  useEffect(() => {
    return () => {
      if (activeReset === reset) {
        window.speechSynthesis.cancel();
        activeReset = null;
      }
    };
  }, [reset]);

  if (!('speechSynthesis' in window)) return null;

  const start = () => {
    stopAllSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.95;
    const zhVoice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('zh'));
    if (zhVoice) utterance.voice = zhVoice;
    const finish = () => {
      if (activeReset === reset) activeReset = null;
      reset();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    activeReset = reset;
    setStatus('speaking');
    window.speechSynthesis.speak(utterance);
  };

  const pause = () => {
    window.speechSynthesis.pause();
    setStatus('paused');
  };

  const resume = () => {
    window.speechSynthesis.resume();
    setStatus('speaking');
  };

  const btnClass = 'flex items-center gap-1 border px-3 py-1.5 text-sm font-semibold';
  const btnStyle = {
    borderColor: 'var(--site-border)',
    borderRadius: 'var(--site-radius)',
    background: 'var(--site-surface)',
    color: 'var(--site-accent)',
  } as const;

  return (
    <div className="flex flex-wrap gap-2" aria-label="朗读控制">
      {status === 'idle' && (
        <button type="button" onClick={start} className={btnClass} style={btnStyle}>
          🔊 朗读给我听
        </button>
      )}
      {status === 'speaking' && (
        <button type="button" onClick={pause} className={btnClass} style={btnStyle}>
          ⏸ 暂停朗读
        </button>
      )}
      {status === 'paused' && (
        <button type="button" onClick={resume} className={btnClass} style={btnStyle}>
          ▶ 继续朗读
        </button>
      )}
      {status !== 'idle' && (
        <button type="button" onClick={stopAllSpeech} className={btnClass} style={btnStyle}>
          ⏹ 停止
        </button>
      )}
    </div>
  );
}