import { useState, useEffect } from 'react';
import { Trophy, CheckCircle2, XCircle, RefreshCcw, Sparkles, Medal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Exam, ExamResult } from '@/src/types';
import { simulateAIGrading } from '@/src/services/geminiService';
import { motion } from 'motion/react';

interface ResultPageProps {
  exam: Exam;
  result: ExamResult;
  onRestart: () => void;
}

export function ResultPage({ exam, result, onRestart }: ResultPageProps) {
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [isLoadingAI, setIsLoadingAI] = useState(true);

  useEffect(() => {
    const getFeedback = async () => {
      const feedback = await simulateAIGrading(exam.name, result.score, result.totalQuestions);
      setAiFeedback(feedback);
      setIsLoadingAI(false);
    };
    getFeedback();
  }, [exam.name, result.score, result.totalQuestions]);

  const percentage = (result.score / result.totalQuestions) * 100;
  const isPassed = percentage >= 60;

  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="space-y-8"
      >
        <Card className={`overflow-hidden border-2 ${result.cheatingDetected ? 'border-destructive' : 'border-primary/20 shadow-2xl'}`}>
          <CardHeader className={`text-center py-10 ${isPassed ? 'bg-green-50' : 'bg-destructive/5'}`}>
            <div className="mx-auto mb-4 relative">
              {isPassed ? (
                <div className="bg-green-100 p-6 rounded-full inline-block">
                  <Trophy className="h-16 w-16 text-green-600" />
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                    className="absolute -top-2 -right-2"
                  >
                    <Sparkles className="h-8 w-8 text-yellow-500" />
                  </motion.div>
                </div>
              ) : (
                <div className="bg-destructive/10 p-6 rounded-full inline-block">
                  <Medal className="h-16 w-16 text-destructive" />
                </div>
              )}
            </div>
            <CardTitle className="text-4xl font-black tracking-tight">
              {result.cheatingDetected ? 'Exam Invalidated' : isPassed ? 'Congratulations!' : 'Keep Practicing!'}
            </CardTitle>
            <CardDescription className="text-lg font-medium mt-2">
              {result.cheatingDetected 
                ? 'Suspicious activity was detected during your session.' 
                : `You scored ${result.score} out of ${result.totalQuestions}`}
            </CardDescription>
          </CardHeader>

          <CardContent className="py-8 space-y-8">
            {/* Score Display */}
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <span className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Overall Performance</span>
                <span className="text-3xl font-black text-primary">{Math.round(percentage)}%</span>
              </div>
              <Progress value={percentage} className="h-4" />
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-muted/50 border text-center">
                <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Rank</p>
                <p className="text-2xl font-black">#{result.rank}</p>
              </div>
              <div className="p-4 rounded-2xl bg-muted/50 border text-center">
                <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Correct</p>
                <p className="text-2xl font-black text-green-600">{result.score}</p>
              </div>
              <div className="p-4 rounded-2xl bg-muted/50 border text-center col-span-2 md:col-span-1">
                <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Status</p>
                <Badge variant={result.cheatingDetected ? 'destructive' : isPassed ? 'default' : 'secondary'} className="text-sm px-3">
                  {result.cheatingDetected ? 'Cheating' : isPassed ? 'Passed' : 'Failed'}
                </Badge>
              </div>
            </div>

            {/* AI Feedback */}
            <Card className="bg-primary/5 border-primary/10 overflow-hidden">
              <CardHeader className="py-3 px-4 bg-primary/10 flex flex-row items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <CardTitle className="text-sm font-bold uppercase tracking-wider">Automated Examiner Feedback</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {isLoadingAI ? (
                  <div className="flex items-center gap-3 text-muted-foreground animate-pulse">
                    <RefreshCcw className="h-4 w-4 animate-spin" />
                    <span>Analyzing your performance...</span>
                  </div>
                ) : (
                  <p className="text-lg font-medium italic leading-relaxed">"{aiFeedback}"</p>
                )}
              </CardContent>
            </Card>

            {/* Detailed Review */}
            <div className="space-y-4">
              <h3 className="font-bold text-lg">Question Review</h3>
              <div className="space-y-3">
                {exam.questions.map((q, idx) => {
                  const isCorrect = result.correctAnswers.includes(q.id);
                  return (
                    <div key={q.id} className="flex items-center justify-between p-4 rounded-xl border bg-background">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-muted-foreground">Q{idx + 1}</span>
                        <p className="text-sm font-medium truncate max-w-[200px] md:max-w-md">{q.text}</p>
                      </div>
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-destructive shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>

          <CardFooter className="bg-muted/30 p-6 flex justify-center">
            <Button onClick={onRestart} variant="outline" size="lg" className="gap-2 px-8 font-bold">
              <RefreshCcw className="h-4 w-4" /> Back to Home
            </Button>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}
