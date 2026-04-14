import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Shield, ShieldOff, AlertTriangle, CheckCircle,
  Users, RefreshCw, Send, StopCircle, Trash2, Bell, X, MessageSquare,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { stopExam, deleteExam } from '../services/apiService';
import { motion, AnimatePresence } from 'motion/react';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const WS_URL = BASE_URL.replace('http', 'ws');

interface Student {
  student_id: string;
  student_name: string;
  online: boolean;
  frozen: boolean;
  violations: Violation[];
  submitted: boolean;
}

interface Violation {
  violation_type: string;
  confidence?: number;
  notes?: string;
  time: string;
}

// Live alert shown in the banner when a violation comes in
interface LiveAlert {
  id: string;
  studentName: string;
  studentId: string;
  violationType: string;
  time: string;
}

interface Props {
  examId: string;
  examName: string;
  sessionCode: string;
  onBack: () => void;
}

export function TeacherDashboard({ examId, examName, sessionCode, onBack }: Props) {
  const [students, setStudents] = useState<Record<string, Student>>({});
  const [connected, setConnected] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [examStopped, setExamStopped] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Live alert queue — teacher sees these and decides what to do
  const [liveAlerts, setLiveAlerts] = useState<LiveAlert[]>([]);

  const wsRef = useRef<WebSocket | null>(null);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLog(prev => [`[${time}] ${msg}`, ...prev].slice(0, 50));
  };

  const dismissAlert = (id: string) => {
    setLiveAlerts(prev => prev.filter(a => a.id !== id));
  };

  // Send a warning message to a specific student via WS
  const sendWarning = useCallback((studentId: string, studentName: string, alertId: string) => {
    wsRef.current?.send(JSON.stringify({
      action: 'warn',
      student_id: studentId,
      message: 'The teacher has issued you a warning. Please focus on your exam.',
    }));
    addLog(`⚠️ Warning sent to ${studentName}`);
    dismissAlert(alertId);
  }, []);

  // ── WebSocket: teacher channel ──────────────────────────────────────────
  useEffect(() => {
    const ws = new WebSocket(`${WS_URL}/proctor/ws/teacher/${examId}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      addLog('📡 Connected to live dashboard');
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);

        if (msg.type === 'student_joined') {
          setStudents(prev => ({
            ...prev,
            [msg.student_id]: {
              student_id: msg.student_id,
              student_name: msg.student_name || msg.student_id,
              online: true,
              frozen: false,
              violations: [],
              submitted: false,
            },
          }));
          addLog(`✅ ${msg.student_name || msg.student_id} joined`);
        }

        if (msg.type === 'student_left') {
          setStudents(prev => ({
            ...prev,
            [msg.student_id]: { ...prev[msg.student_id], online: false },
          }));
          addLog(`⚠️ ${msg.student_id} disconnected`);
        }

        if (msg.type === 'violation') {
          const sName = msg.student_name || msg.student_id;

          // Update student violations list
          setStudents(prev => {
            const s = prev[msg.student_id] || {
              student_id: msg.student_id,
              student_name: sName,
              online: true,
              frozen: false,
              violations: [],
              submitted: false,
            };
            return {
              ...prev,
              [msg.student_id]: {
                ...s,
                student_name: sName,
                violations: [
                  { violation_type: msg.violation_type, confidence: msg.confidence, notes: msg.notes, time: msg.time },
                  ...s.violations,
                ],
              },
            };
          });

          // Push a live alert for the teacher to act on
          const alertId = `${msg.student_id}-${Date.now()}`;
          setLiveAlerts(prev => [
            {
              id: alertId,
              studentName: sName,
              studentId: msg.student_id,
              violationType: msg.violation_type,
              time: new Date().toLocaleTimeString(),
            },
            ...prev,
          ].slice(0, 5)); // keep max 5 stacked alerts

          addLog(`🚨 ${sName}: ${msg.violation_type}`);

          // Auto-dismiss alert after 12 seconds if teacher does nothing
          setTimeout(() => dismissAlert(alertId), 12000);
        }

        if (msg.type === 'exam_stopped') {
          setExamStopped(true);
          setStudents(prev => {
            const updated = { ...prev };
            Object.keys(updated).forEach(id => {
              updated[id] = { ...updated[id], submitted: true, frozen: false };
            });
            return updated;
          });
          addLog('🛑 Exam stopped — all students auto-submitted');
        }

        if (msg.type === 'student_submitted') {
          setStudents(prev => ({
            ...prev,
            [msg.student_id]: { ...prev[msg.student_id], submitted: true, frozen: false },
          }));
          addLog(`📝 ${msg.student_name || msg.student_id} submitted`);
        }
      } catch {}
    };

    ws.onclose = () => {
      setConnected(false);
      addLog('❌ Disconnected from dashboard');
    };

    return () => ws.close();
  }, [examId]);

  // ── Load existing violations on mount ───────────────────────────────────
  useEffect(() => {
    const currentToken = localStorage.getItem('token');
    if (!currentToken) return;

    fetch(`${BASE_URL}/proctor/violations/${examId}`, {
      headers: { Authorization: `Bearer ${currentToken}` },
    })
      .then(r => r.json())
      .then((violations: any[]) => {
        const map: Record<string, Student> = {};
        violations.forEach(v => {
          if (!map[v.student_id]) {
            map[v.student_id] = {
              student_id: v.student_id,
              student_name: v.student_name,
              online: false,
              frozen: false,
              violations: [],
              submitted: false,
            };
          }
          map[v.student_id].violations.push({
            violation_type: v.violation_type,
            confidence: v.confidence,
            notes: v.notes,
            time: v.detected_at,
          });
        });
        setStudents(prev => ({ ...map, ...prev }));
      })
      .catch(() => {});
  }, [examId]);

  // ── Actions ───────────────────────────────────────────────────────────
  const freeze = (studentId: string) => {
    wsRef.current?.send(JSON.stringify({ action: 'freeze', student_id: studentId }));
    setStudents(prev => ({ ...prev, [studentId]: { ...prev[studentId], frozen: true } }));
    addLog(`🔒 Froze ${students[studentId]?.student_name}`);
  };

  const unfreeze = (studentId: string) => {
    wsRef.current?.send(JSON.stringify({ action: 'unfreeze', student_id: studentId }));
    setStudents(prev => ({ ...prev, [studentId]: { ...prev[studentId], frozen: false } }));
    addLog(`🔓 Unfroze ${students[studentId]?.student_name}`);
  };

  const manualSubmit = async (studentId: string) => {
    if (!confirm(`Force submit exam for ${students[studentId]?.student_name}?`)) return;
    const currentToken = localStorage.getItem('token');
    try {
      const res = await fetch(`${BASE_URL}/results/manual-submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ exam_id: examId, student_id: studentId }),
      });
      if (res.ok) {
        setStudents(prev => ({ ...prev, [studentId]: { ...prev[studentId], submitted: true, frozen: false } }));
        addLog(`📝 Manually submitted for ${students[studentId]?.student_name}`);
      }
    } catch {
      addLog(`❌ Failed to submit for ${studentId}`);
    }
  };

  const handleStopExam = async () => {
    if (!confirm('Stop the exam? All students will be auto-submitted immediately.')) return;
    setStopping(true);
    try {
      await stopExam(examId);
      setExamStopped(true);
      setStudents(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(id => {
          updated[id] = { ...updated[id], submitted: true, frozen: false };
        });
        return updated;
      });
      addLog('🛑 Exam stopped — all students auto-submitted');
    } catch (err: any) {
      addLog(`❌ Stop failed: ${err.message}`);
    } finally {
      setStopping(false);
    }
  };

  const handleDeleteExam = async () => {
    if (!confirm('Delete this exam permanently? All results and violations will be lost.')) return;
    setDeleting(true);
    try {
      await deleteExam(examId);
      addLog('🗑️ Exam deleted');
      onBack();
    } catch (err: any) {
      addLog(`❌ Delete failed: ${err.message}`);
      setDeleting(false);
    }
  };

  // ── Derived stats ────────────────────────────────────────────────────
  const studentList = Object.values(students);
  const onlineCount = studentList.filter(s => s.online).length;
  const alertCount = studentList.filter(s => s.violations.length > 0).length;
  const submittedCount = studentList.filter(s => s.submitted).length;

  const violationColor = (type: string) => {
    if (type === 'tab_switch') return 'text-orange-500';
    if (type === 'no_face' || type === 'No face detected') return 'text-red-500';
    if (type === 'multiple_faces') return 'text-red-600';
    if (type === 'phone') return 'text-purple-500';
    return 'text-yellow-500';
  };

  const violationBg = (type: string) => {
    if (type === 'tab_switch') return 'bg-orange-500';
    if (type === 'no_face' || type === 'No face detected') return 'bg-red-500';
    if (type.toLowerCase().includes('eye') || type.toLowerCase().includes('looking')) return 'bg-amber-500';
    if (type === 'multiple_faces') return 'bg-red-600';
    return 'bg-yellow-500';
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-muted/20 p-4">
      <div className="max-w-7xl mx-auto">

        {/* ── Live alert banner (top-right, stacked) ─────────────────────── */}
        <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 w-80">
          <AnimatePresence>
            {liveAlerts.map(alert => (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, x: 60, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 60, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="bg-background border-2 border-destructive/60 rounded-xl shadow-2xl overflow-hidden"
              >
                {/* Colored top bar */}
                <div className={`h-1 w-full ${violationBg(alert.violationType)}`} />

                <div className="p-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-1 rounded-full ${violationBg(alert.violationType)} bg-opacity-10`}>
                        <Bell className="h-3.5 w-3.5 text-destructive" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-foreground">{alert.studentName}</p>
                        <p className="text-xs text-muted-foreground">{alert.time}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => dismissAlert(alert.id)}
                      className="text-muted-foreground hover:text-foreground transition"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="text-xs font-semibold text-destructive mb-3 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    {alert.violationType.replace(/_/g, ' ')}
                  </p>

                  {/* Teacher decision buttons */}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-7 text-xs gap-1 text-amber-600 border-amber-300 hover:bg-amber-50"
                      onClick={() => sendWarning(alert.studentId, alert.studentName, alert.id)}
                    >
                      <MessageSquare className="h-3 w-3" /> Warn student
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs text-muted-foreground"
                      onClick={() => dismissAlert(alert.id)}
                    >
                      Ignore
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">{examName}</h1>
            <p className="text-muted-foreground text-sm">
              Session: <span className="font-mono font-bold text-primary">{sessionCode}</span>
              {' · '}
              <span className={connected ? 'text-green-500' : 'text-red-500'}>
                {connected ? '● Live' : '○ Disconnected'}
              </span>
              {examStopped && (
                <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">
                  STOPPED
                </span>
              )}
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2">
              <Users className="h-4 w-4 text-primary" />
              <span className="font-bold">{onlineCount}</span>
              <span className="text-muted-foreground text-xs">online</span>
            </div>
            <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="font-bold">{alertCount}</span>
              <span className="text-muted-foreground text-xs">alerts</span>
            </div>
            <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="font-bold">{submittedCount}</span>
              <span className="text-muted-foreground text-xs">submitted</span>
            </div>

            {!examStopped && (
              <Button
                variant="destructive"
                onClick={handleStopExam}
                disabled={stopping}
                className="gap-2"
              >
                <StopCircle className="h-4 w-4" />
                {stopping ? 'Stopping…' : 'Stop Exam'}
              </Button>
            )}

            <Button
              variant="outline"
              onClick={handleDeleteExam}
              disabled={deleting}
              className="gap-2 text-destructive border-destructive/40 hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Deleting…' : 'Delete Exam'}
            </Button>

            <Button variant="outline" onClick={onBack}>← Back</Button>
          </div>
        </div>

        {/* ── Stopped banner ──────────────────────────────────────────────── */}
        {examStopped && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center gap-2">
            <StopCircle className="h-4 w-4 shrink-0" />
            Exam has been stopped. All students have been auto-submitted.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* ── Student Cards ─────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-3">
            {studentList.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p>Waiting for students to join…</p>
                  <p className="text-xs mt-1">
                    Share code: <span className="font-mono font-bold text-primary">{sessionCode}</span>
                  </p>
                </CardContent>
              </Card>
            )}

            {studentList.map(student => (
              <Card
                key={student.student_id}
                className={`border-2 transition-colors ${
                  student.submitted
                    ? 'border-green-400/50 bg-green-50/20'
                    : student.frozen
                    ? 'border-blue-400 bg-blue-50/30'
                    : student.violations.length >= 3
                    ? 'border-destructive/50 bg-destructive/5'
                    : student.violations.length > 0
                    ? 'border-orange-400/50 bg-orange-50/20'
                    : 'border-transparent'
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${student.online ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span className="font-semibold truncate">{student.student_name}</span>
                        {student.submitted && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Submitted</span>
                        )}
                        {student.frozen && !student.submitted && (
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Frozen</span>
                        )}
                        {student.violations.length > 0 && (
                          <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full ml-auto">
                            {student.violations.length} violation{student.violations.length !== 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      {student.violations.length > 0 && (
                        <div className="space-y-1 mt-2">
                          {student.violations.slice(0, 3).map((v, i) => (
                            <div key={i} className={`text-xs flex items-center gap-1 ${violationColor(v.violation_type)}`}>
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span className="font-medium">{v.violation_type.replace(/_/g, ' ')}</span>
                              {v.confidence && (
                                <span className="text-muted-foreground">({Math.round(v.confidence * 100)}%)</span>
                              )}
                              <span className="text-muted-foreground ml-auto">
                                {new Date(v.time).toLocaleTimeString()}
                              </span>
                            </div>
                          ))}
                          {student.violations.length > 3 && (
                            <p className="text-xs text-muted-foreground">
                              +{student.violations.length - 3} more violations
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {!student.submitted && !examStopped && (
                      <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                        {/* Warn button */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const fakeAlertId = `manual-${student.student_id}-${Date.now()}`;
                            sendWarning(student.student_id, student.student_name, fakeAlertId);
                          }}
                          className="gap-1 text-amber-600 border-amber-300 hover:bg-amber-50"
                        >
                          <MessageSquare className="h-3 w-3" /> Warn
                        </Button>

                        {student.frozen ? (
                          <Button size="sm" variant="outline" onClick={() => unfreeze(student.student_id)} className="gap-1">
                            <ShieldOff className="h-3 w-3" /> Unfreeze
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => freeze(student.student_id)}
                            className="gap-1 text-blue-600 border-blue-300 hover:bg-blue-50"
                          >
                            <Shield className="h-3 w-3" /> Freeze
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => manualSubmit(student.student_id)}
                          className="gap-1"
                        >
                          <Send className="h-3 w-3" /> Submit
                        </Button>
                      </div>
                    )}
                    {student.submitted && (
                      <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* ── Live Log ─────────────────────────────────────────────────── */}
          <div>
            <Card className="h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <RefreshCw className="h-4 w-4" /> Live Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1 max-h-[500px] overflow-y-auto">
                  {log.length === 0 && (
                    <p className="text-xs text-muted-foreground">No activity yet…</p>
                  )}
                  {log.map((entry, i) => (
                    <p key={i} className="text-xs text-muted-foreground font-mono border-b border-border/30 pb-1">
                      {entry}
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}