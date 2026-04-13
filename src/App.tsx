/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { TeacherCreateExam } from './pages/TeacherCreateExam';
import { StudentLogin } from './pages/StudentLogin';
import { Instructions } from './pages/Instructions';
import { ExamPage } from './pages/ExamPage';
import { ResultPage } from './pages/ResultPage';
import { UserRole, Exam, StudentInfo, ExamResult } from './types';
import { motion, AnimatePresence } from 'motion/react';

type Page = 'home' | 'teacher-create' | 'student-login' | 'instructions' | 'exam' | 'result';

export default function App() {
  const [role, setRole] = useState<UserRole>('student');
  const [currentPage, setCurrentPage] = useState<Page>('student-login');
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [examResult, setExamResult] = useState<ExamResult | null>(null);

  // Mock data for initial state if needed
  const handleSwitchRole = () => {
    const newRole = role === 'teacher' ? 'student' : 'teacher';
    setRole(newRole);
    setCurrentPage(newRole === 'teacher' ? 'teacher-create' : 'student-login');
  };

  const handlePublishExam = (exam: Exam) => {
    setActiveExam(exam);
    // In a real app, we'd save this to a backend
    alert(`Exam Published! Session Code: ${exam.sessionCode}`);
  };

  const handleStudentLogin = (info: StudentInfo) => {
    if (activeExam && info.sessionCode === activeExam.sessionCode) {
      setStudentInfo(info);
      setCurrentPage('instructions');
    } else {
      alert("Invalid session code or no active exam found. (Hint: Switch to Teacher role to create an exam first)");
    }
  };

  const handleStartExam = () => {
    setCurrentPage('exam');
  };

  const handleSubmitExam = (answers: Record<string, any>, cheatingDetected: boolean) => {
    if (!activeExam) return;

    let score = 0;
    const correctAnswers: string[] = [];

    activeExam.questions.forEach(q => {
      const studentAnswer = answers[q.id];
      const correctAnswer = q.correctAnswer;

      let isCorrect = false;
      if (q.type === 'checkbox') {
        if (Array.isArray(studentAnswer) && Array.isArray(correctAnswer)) {
          isCorrect = studentAnswer.length === correctAnswer.length && 
                      studentAnswer.every(val => correctAnswer.includes(val));
        }
      } else if (q.type === 'mc_grid' || q.type === 'checkbox_grid') {
        // Simple JSON string comparison for grids in this prototype
        isCorrect = JSON.stringify(studentAnswer) === JSON.stringify(correctAnswer);
      } else {
        isCorrect = studentAnswer === correctAnswer;
      }

      if (isCorrect) {
        score++;
        correctAnswers.push(q.id);
      }
    });

    const result: ExamResult = {
      score,
      totalQuestions: activeExam.questions.length,
      correctAnswers,
      rank: Math.floor(Math.random() * 10) + 1, // Mock rank
      cheatingDetected,
    };

    setExamResult(result);
    setCurrentPage('result');
  };

  const handleRestart = () => {
    setStudentInfo(null);
    setExamResult(null);
    setCurrentPage(role === 'teacher' ? 'teacher-create' : 'student-login');
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans antialiased">
      <Navbar 
        role={role} 
        onSwitchRole={handleSwitchRole} 
        userName={studentInfo?.name}
        onLogout={studentInfo ? handleRestart : undefined}
      />
      
      <main>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {currentPage === 'teacher-create' && (
              <TeacherCreateExam onPublish={handlePublishExam} />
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
              <ExamPage 
                exam={activeExam} 
                onSubmit={handleSubmitExam} 
              />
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

      {/* Footer Info */}
      {currentPage === 'student-login' && !activeExam && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 text-center w-full px-4">
          <div className="inline-block bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium border border-primary/20">
            💡 Tip: Switch to <strong>Teacher</strong> role to create an exam and get a session code.
          </div>
        </div>
      )}
    </div>
  );
}

