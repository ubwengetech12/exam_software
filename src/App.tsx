import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { TeacherCreateExam } from './pages/TeacherCreateExam';
import { TeacherAuthModal } from './components/TeacherAuthModal';
import { TeacherDashboard } from './pages/TeacherDashboard';
import { StudentLogin } from './pages/StudentLogin';
import { Instructions } from './pages/Instructions';
import { ExamPage } from './pages/ExamPage';
import { ResultPage } from './pages/ResultPage';
import { UserRole, Exam, StudentInfo, ExamResult } from './types';
import { motion, AnimatePresence } from 'motion/react';
import {
  studentJoin,
  createExam,
  activateExam,
  joinExam,
  submitExam,
  getSavedUser,
  logout,
} from './services/apiService';

type Page =
  | 'teacher-auth'
  | 'teacher-create'
  | 'teacher-dashboard'
  | 'student-login'
  | 'instructions'
  | 'exam'
  | 'result';

function mapExam(raw: any): Exam {
  return {
    id: raw.id,
    name: raw.name,
    sessionCode: raw.session_code,
    duration: raw.duration_minutes,
    startTime: raw.created_at ?? '',
    endTime: raw.created_at ?? '',
    questions: (raw.questions ?? []).map((q: any) => ({
      id: q.id,
      text: q.text,
      type: q.question_type,
      options: q.options ?? [],
      correctAnswer: q.correct_answer ?? '',
    })),
  };
}

export default function App() {
  const [role, setRole] = useState<UserRole>('student');
  const [currentPage, setCurrentPage] = useState<Page>('student-login');
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [examResult, setExamResult] = useState<ExamResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Restore session on page refresh
  useEffect(() => {
    const saved = getSavedUser();
    if (saved?.role === 'teacher') {
      setRole('teacher');
      setCurrentPage('teacher-create');
    }
  }, []);

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(null), 5000);
  };

  const handleSwitchRole = () => {
    const newRole = role === 'teacher' ? 'student' : 'teacher';
    setRole(newRole);
    logout();
    setActiveExam(null);
    setStudentInfo(null);
    setExamResult(null);
    setCurrentPage(newRole === 'teacher' ? 'teacher-auth' : 'student-login');
  };

  const handleTeacherAuthSuccess = () => {
    setCurrentPage('teacher-create');
  };

  const handlePublishExam = async (exam: Exam) => {
    setLoading(true);
    try {
      const payload = {
        name: exam.name,
        duration_minutes: exam.duration,
        questions: exam.questions.map((q, i) => ({
          text: q.text,
          question_type: q.type,
          options: q.options ?? null,
          correct_answer: q.correctAnswer ?? null,
          order_index: i,
        })),
      };

      const created = await createExam(payload);
      await activateExam(created.id);
      const mapped = mapExam(created);
      setActiveExam(mapped);

      // Go straight to teacher dashboard for this exam
      setCurrentPage('teacher-dashboard');
    } catch (err: any) {
      if (
        err.message?.toLowerCase().includes('401') ||
        err.message?.toLowerCase().includes('unauthorized')
      ) {
        logout();
        setCurrentPage('teacher-auth');
      } else {
        showError(err.message ?? 'Failed to publish exam');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStudentLogin = async (info: StudentInfo) => {
    setLoading(true);
    try {
      await studentJoin(info.name, info.email, info.sessionCode);
      const examData = await joinExam(info.sessionCode);
      setActiveExam(mapExam(examData));
      setStudentInfo(info);
      setCurrentPage('instructions');
    } catch (err: any) {
      showError(err.message ?? 'Invalid session code or exam not active.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartExam = () => setCurrentPage('exam');

  const handleSubmitExam = async (answers: Record<string, any>, cheatingDetected: boolean) => {
    if (!activeExam) return;
    setLoading(true);
    try {
      const result = await submitExam({
        exam_id: activeExam.id!,
        answers,
        cheating_detected: cheatingDetected,
        violation_count: 0,
      });
      setExamResult({
        score: result.score,
        totalQuestions: result.total_questions,
        correctAnswers: result.correct_answers,
        rank: result.rank,
        cheatingDetected: result.cheating_detected,
      });
      setCurrentPage('result');
    } catch {
      // Fallback: grade locally if backend unreachable
      let score = 0;
      const correctAnswers: string[] = [];
      activeExam.questions.forEach(q => {
        if (answers[q.id] === q.correctAnswer) {
          score++;
          correctAnswers.push(q.id);
        }
      });
      setExamResult({
        score,
        totalQuestions: activeExam.questions.length,
        correctAnswers,
        rank: 1,
        cheatingDetected,
      });
      setCurrentPage('result');
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = () => {
    setStudentInfo(null);
    setExamResult(null);
    logout();
    setCurrentPage(role === 'teacher' ? 'teacher-auth' : 'student-login');
  };

  const savedUser = getSavedUser();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans antialiased">
      <Navbar
        role={role}
        onSwitchRole={handleSwitchRole}
        userName={studentInfo?.name ?? savedUser?.name}
        onLogout={studentInfo || savedUser ? handleRestart : undefined}
      />

      {error && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-destructive text-white px-6 py-3 rounded-xl shadow-xl text-sm font-medium max-w-sm text-center">
          {error}
        </div>
      )}

      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">Connecting to server...</p>
          </div>
        </div>
      )}

      <main>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {currentPage === 'teacher-auth' && (
              <TeacherAuthModal onSuccess={handleTeacherAuthSuccess} />
            )}

            {currentPage === 'teacher-create' && (
              <TeacherCreateExam onPublish={handlePublishExam} />
            )}

            {currentPage === 'teacher-dashboard' && activeExam && (
              <TeacherDashboard
                examId={activeExam.id}
                examName={activeExam.name}
                sessionCode={activeExam.sessionCode}
                onBack={() => setCurrentPage('teacher-create')}
              />
            )}

            {currentPage === 'student-login' && (
              <StudentLogin onLogin={handleStudentLogin} />
            )}

            {currentPage === 'instructions' && activeExam && (
              <Instructions
                examName={activeExam.name}
                duration={activeExam.duration}
                onStart={handleStartExam}
              />
            )}

            {currentPage === 'exam' && activeExam && (
              <ExamPage exam={activeExam} onSubmit={handleSubmitExam} />
            )}

            {currentPage === 'result' && activeExam && examResult && (
              <ResultPage
                exam={activeExam}
                result={examResult}
                onRestart={handleRestart}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {currentPage === 'student-login' && !activeExam && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 text-center w-full px-4">
          <div className="inline-block bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium border border-primary/20">
            Tip: Switch to Teacher role to create an exam and get a session code.
          </div>
        </div>
      )}
    </div>
  );
}