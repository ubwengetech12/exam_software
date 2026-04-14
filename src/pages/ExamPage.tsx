import { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronRight, ChevronLeft, Send, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Exam } from '@/src/types';
import { Timer } from '@/src/components/Timer';
import { QuestionCard } from '@/src/components/QuestionCard';
import { WarningBox } from '@/src/components/WarningBox';
import { ProctoringMonitor } from '@/src/components/ProctoringMonitor';
import { motion, AnimatePresence } from 'motion/react';

const BASE_URL = 'http://localhost:8000';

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
  const [isFrozen, setIsFrozen] = useState(false);
  const [frozenMessage, setFrozenMessage] = useState('');
  const maxWarnings = 5;

  const wsRef = useRef<WebSocket | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  // Get student info from localStorage
  const userRaw = localStorage.getItem('user');
  const user = userRaw ? JSON.parse(userRaw) : null;
  const studentId = user?.user_id ?? user?.id ?? 'unknown';
  const studentName = user?.name ?? 'Student';

  // ----- WebSocket connection to backend -----
  useEffect(() => {
    if (!exam.id || !studentId) return;

    const ws = new WebSocket(
      `ws://localhost:8000/proctor/ws/student/${studentId}/${exam.id}`
    );
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'frozen') {
          setIsFrozen(true);
          setFrozenMessage(msg.message ?? 'Your exam has been paused by the teacher.');
        } else if (msg.type === 'unfrozen') {
          setIsFrozen(false);
          setFrozenMessage('');
        } else if (msg.type === 'exam_stopped') {
          // Teacher manually stopped the exam — submit without cheating flag
          setTimeout(() => onSubmit(answersRef.current, false), 1500);
        } else if (msg.type === 'warning_sent') {
          // Teacher sent a warning to this student
          triggerWarning(msg.message ?? 'Warning from teacher.', 'teacher_warning');
        }
      } catch {}
    };

    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 10000);

    return () => {
      clearInterval(heartbeat);
      ws.close();
    };
  }, [exam.id, studentId]);

  // ----- Log violation to backend -----
  const logViolation = useCallback(async (violationType: string, notes?: string) => {
    try {
      await fetch(`${BASE_URL}/proctor/violation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam_id: exam.id,
          student_id: studentId,
          student_name: studentName,
          violation_type: violationType,
          confidence: 0.9,
          notes: notes ?? violationType,
        }),
      });
    } catch {}
  }, [exam.id, studentId, studentName]);

  // ----- Trigger a warning (tab switch etc) -----
  // Only logs + shows warning — never terminates the exam
  const triggerWarning = useCallback((msg: string, violationType: string) => {
    logViolation(violationType, msg);
    setLastWarning(msg);
    setWarnings(prev => prev + 1); // just count, no auto-submit
  }, [logViolation]);

  // ----- Tab / window focus proctoring -----
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerWarning('Tab switching detected! Stay on the exam page.', 'tab_switch');
      }
    };

    const handleBlur = () => {
      triggerWarning('Window focus lost! This activity is being recorded.', 'tab_switch');
    };

    const blockContextMenu = (e: MouseEvent) => e.preventDefault();

    const blockKeys = (e: KeyboardEvent) => {
      const blocked =
        e.key === 'F12' ||
        (e.ctrlKey && ['t', 'w', 'n', 'r', 'Tab'].includes(e.key)) ||
        (e.altKey && e.key === 'Tab');
      if (blocked) {
        e.preventDefault();
        triggerWarning('Keyboard shortcut blocked during exam.', 'tab_switch');
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('contextmenu', blockContextMenu);
    window.addEventListener('keydown', blockKeys);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('contextmenu', blockContextMenu);
      window.removeEventListener('keydown', blockKeys);
    };
  }, [triggerWarning]);

  // ----- ProctoringMonitor violation callback -----
  // Only logs + shows warning — never terminates the exam
  const handleCameraViolation = useCallback((type: string, notes: string) => {
    logViolation(type, notes);
    setLastWarning(`AI detected: ${type}`);
    setWarnings(prev => prev + 1); // just count, no auto-submit
  }, [logViolation]);

  const handleSelectAnswer = (ans: string) => {
    setAnswers(prev => ({ ...prev, [exam.questions[currentIdx].id]: ans }));
  };

  const progress = (Object.keys(answers).length / exam.questions.length) * 100;

  // ----- FROZEN overlay -----
  if (isFrozen) {
    return (
      <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-4 text-center bg-blue-50/50">
        <div className="bg-blue-100 p-8 rounded-full mb-6">
          <Lock className="h-20 w-20 text-blue-600" />
        </div>
        <h1 className="text-4xl font-bold text-blue-700 mb-4">Exam Paused</h1>
        <p className="text-xl text-muted-foreground max-w-md">{frozenMessage}</p>
        <p className="text-sm text-muted-foreground mt-4">Please wait for the teacher to resume your exam.</p>
      </div>
    );
  }

  // Warnings are logged but exam continues — teacher decides what to do

  return (
    <div className="min-h-[calc(100vh-64px)] bg-muted/20 pb-24">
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

      {/* ── Main layout: questions left, proctor panel right ── */}
      <div className="container mx-auto px-4 py-8">
        <div className="flex gap-6 items-start">

          {/* Questions — takes most of the space */}
          <div className="flex-1 min-w-0">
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
          </div>

          {/* Proctor monitor — fixed width sidebar */}
          <div className="w-64 shrink-0 sticky top-36">
            <ProctoringMonitor
              examId={exam.id}
              studentId={studentId}
              studentName={studentName}
              onViolation={handleCameraViolation}
            />
          </div>
        </div>
      </div>

      {/* Navigation bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-background border-t p-4 shadow-lg z-40">
        <div className="container mx-auto flex justify-between items-center max-w-3xl">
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
                onClick={() => setCurrentIdx(i)}
                className={`w-2.5 h-2.5 rounded-full transition-colors cursor-pointer ${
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
            <Button
              onClick={() => setCurrentIdx(prev => Math.min(exam.questions.length - 1, prev + 1))}
              className="gap-2"
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          )}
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
            <Button onClick={() => onSubmit(answers, warnings >= 2)} className="bg-green-600 hover:bg-green-700">
              Yes, Submit Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}