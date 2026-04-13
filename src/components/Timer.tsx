import { useState, useEffect } from 'react';
import { Timer as TimerIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TimerProps {
  durationMinutes: number;
  onTimeUp: () => void;
}

export function Timer({ durationMinutes, onTimeUp }: TimerProps) {
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);

  useEffect(() => {
    if (timeLeft <= 0) {
      onTimeUp();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, onTimeUp]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  const isLowTime = timeLeft < 300; // 5 minutes

  return (
    <div className={cn(
      "flex items-center gap-2 px-4 py-2 rounded-full font-mono text-lg font-bold transition-colors",
      isLowTime ? "bg-destructive/10 text-destructive animate-pulse" : "bg-primary/10 text-primary"
    )}>
      <TimerIcon className="h-5 w-5" />
      <span>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </span>
    </div>
  );
}
