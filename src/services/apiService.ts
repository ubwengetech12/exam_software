const BASE_URL = 'http://localhost:8000';

// ─────────────────────────────────────────────
//  Token helpers
// ─────────────────────────────────────────────
export function saveToken(token: string, userData: object) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(userData));
}

export function getToken(): string | null {
  return localStorage.getItem('token');
}

export function getSavedUser(): any {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

export function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('local-teacher-token');
}


// services/apiService.ts
import axios from 'axios';

// This pulls the URL from the Vercel/Local environment variables
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://backend-for-exam.vercel.app';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Example of how your functions should use it
export const createExam = async (payload: any) => {
  const response = await api.post('/exams', payload);
  return response.data;
};

// ─────────────────────────────────────────────
//  Local teacher login → exchange for real JWT
// ─────────────────────────────────────────────
const TEACHER_EMAIL = 'teacher@rmi.ac.rw';
const TEACHER_PASSWORD = 'test123';

async function getAuthToken(): Promise<string> {
  const stored = localStorage.getItem('token');

  if (stored && stored !== 'local-teacher-token') {
    return stored;
  }

  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: TEACHER_EMAIL, password: TEACHER_PASSWORD }),
  });

  if (!res.ok) throw new Error('Teacher login failed');

  const data = await res.json();
  saveToken(data.access_token, {
    user_id: data.user_id,
    name: data.name,
    role: data.role,
  });
  return data.access_token;
}

// ─────────────────────────────────────────────
//  Generic fetch wrapper
// ─────────────────────────────────────────────
async function apiFetch(path: string, options: RequestInit = {}, requireAuth = true) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> ?? {}),
  };

  if (requireAuth) {
    const token = await getAuthToken();
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? 'Request failed');
  }

  return res.json();
}

// ─────────────────────────────────────────────
//  AUTH
// ─────────────────────────────────────────────
export async function studentJoin(name: string, email: string, sessionCode: string) {
  const data = await apiFetch('/auth/student-join', {
    method: 'POST',
    body: JSON.stringify({ name, email, session_code: sessionCode.toUpperCase() }),
  }, false);

  saveToken(data.access_token, {
    user_id: data.user_id,
    name: data.name,
    role: data.role,
  });
  return data;
}

// ─────────────────────────────────────────────
//  EXAMS
// ─────────────────────────────────────────────
export async function createExam(payload: {
  name: string;
  duration_minutes: number;
  questions: {
    text: string;
    question_type: string;
    options?: string[];
    correct_answer?: string;
    order_index: number;
  }[];
}) {
  return apiFetch('/exams/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function activateExam(examId: string) {
  return apiFetch(`/exams/${examId}/activate`, { method: 'PATCH' });
}

export async function deactivateExam(examId: string) {
  return apiFetch(`/exams/${examId}/deactivate`, { method: 'PATCH' });
}

export async function getMyExams() {
  return apiFetch('/exams/my');
}

export async function joinExam(sessionCode: string) {
  return apiFetch(`/exams/join/${sessionCode.toUpperCase()}`);
}

// Stop exam: deactivates it and returns info; frontend WS broadcasts stop to students
export async function stopExam(examId: string) {
  return apiFetch(`/exams/${examId}/stop`, { method: 'POST' });
}

// Delete exam and all its data
export async function deleteExam(examId: string) {
  return apiFetch(`/exams/${examId}`, { method: 'DELETE' });
}

// ─────────────────────────────────────────────
//  RESULTS
// ─────────────────────────────────────────────
export async function submitExam(payload: {
  exam_id: string;
  answers: Record<string, any>;
  cheating_detected: boolean;
  violation_count: number;
}) {
  return apiFetch('/results/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getLeaderboard(examId: string) {
  return apiFetch(`/results/exam/${examId}/leaderboard`);
}

export async function getMyResult(examId: string) {
  return apiFetch(`/results/my/${examId}`);
}

// ─────────────────────────────────────────────
//  PROCTORING
// ─────────────────────────────────────────────
export async function logViolation(payload: {
  exam_id: string;
  student_id: string;
  student_name: string;
  violation_type: string;
  confidence?: number;
  notes?: string;
}) {
  return apiFetch('/proctor/violation', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, false); // student token used automatically from localStorage
}

export async function getViolations(examId: string) {
  return apiFetch(`/proctor/violations/${examId}`);
}

export async function getLiveStudents(examId: string) {
  return apiFetch(`/proctor/live/${examId}`);
}