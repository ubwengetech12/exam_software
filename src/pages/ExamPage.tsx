import { useState, useEffect } from 'react';
import { ChevronRight, ChevronLeft, Send, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Exam, Question } from '@/src/types';
import { Timer } from '@/src/components/Timer';
import { QuestionCard } from '@/src/components/QuestionCard';
import { WarningBox } from '@/src/components/WarningBox';
import { motion, AnimatePresence } from 'motion/react';

interface ExamPageProps {
  exam: Exam;
  onSubmit: (answers: Record<string, any>, cheatingDetected: boolean) => void;
}

export function ExamPage({ exam, onSubmit }: ExamPageProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [warnings, setWarnings] = useState(0);
  const [lastWarning, setLastWarning] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const maxWarnings = 3;

  // Simulate Proctoring
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerWarning("Tab switching detected! Please stay on the exam page.");
      }
    };

    const handleBlur = () => {
      triggerWarning("Window focus lost! This activity is being recorded.");
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    // Random AI warnings simulation
    const interval = setInterval(() => {
      if (Math.random() > 0.95) {
        const msgs = ["Looking away detected", "Talking detected", "Suspicious movement detected"];
        triggerWarning(msgs[Math.floor(Math.random() * msgs.length)]);
      }
    }, 15000);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      clearInterval(interval);
    };
  }, []);

  const triggerWarning = (msg: string) => {
    setWarnings(prev => {
      const next = prev + 1;
      setLastWarning(msg);
      if (next >= maxWarnings) {
        // Auto submit due to cheating
        setTimeout(() => onSubmit(answers, true), 2000);
      }
      return next;
    });
  };

  const handleSelectAnswer = (ans: string) => {
    setAnswers({ ...answers, [exam.questions[currentIdx].id]: ans });
  };

  const progress = ((Object.keys(answers).length) / exam.questions.length) * 100;

  if (warnings >= maxWarnings) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-destructive/10 p-8 rounded-full mb-6">
          <AlertCircle className="h-20 w-20 text-destructive animate-bounce" />
        </div>
        <h1 className="text-4xl font-bold text-destructive mb-4">Exam Terminated</h1>
        <p className="text-xl text-muted-foreground max-w-md">
          Exam submitted automatically due to multiple proctoring violations (cheating detected).
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-muted/20 pb-20">
      <WarningBox message={lastWarning} count={warnings} max={maxWarnings} />

      {/* Exam Header */}
      <div className="bg-background border-b sticky top-16 z-40 shadow-sm">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Exam in Progress</span>
            <span className="font-bold truncate max-w-[200px] md:max-w-md">{exam.name}</span>
          </div>
          <Timer durationMinutes={exam.duration} onTimeUp={() => onSubmit(answers, false)} />
        </div>
        <Progress value={progress} className="h-1 rounded-none" />
      </div>

      <div className="container mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIdx}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            <QuestionCard
              question={exam.questions[currentIdx]}
              index={currentIdx}
              total={exam.questions.length}
              selectedAnswer={answers[exam.questions[currentIdx].id]}
              onSelectAnswer={handleSelectAnswer}
            />
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <div className="fixed bottom-0 left-0 right-0 bg-background border-t p-4 shadow-lg z-40">
          <div className="container mx-auto flex justify-between items-center max-w-2xl">
            <Button
              variant="outline"
              onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
              disabled={currentIdx === 0}
              className="gap-2"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>

            <div className="hidden md:flex gap-1">
              {exam.questions.map((_, i) => (
                <div 
                  key={i} 
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    i === currentIdx ? 'bg-primary' : answers[exam.questions[i].id] ? 'bg-primary/40' : 'bg-muted'
                  }`}
                />
              ))}
            </div>

            {currentIdx === exam.questions.length - 1 ? (
              <Button onClick={() => setShowConfirm(true)} className="gap-2 bg-green-600 hover:bg-green-700">
                Submit Exam <Send className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => setCurrentIdx(prev => Math.min(exam.questions.length - 1, prev + 1))} className="gap-2">
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Confirm Submit Modal */}
      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ready to submit?</DialogTitle>
            <DialogDescription>
              You have answered {Object.keys(answers).length} out of {exam.questions.length} questions. 
              Once submitted, you cannot change your answers.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowConfirm(false)}>Review Answers</Button>
            <Button onClick={() => onSubmit(answers, false)} className="bg-green-600 hover:bg-green-700">Yes, Submit Now</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
