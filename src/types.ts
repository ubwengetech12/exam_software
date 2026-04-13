export type UserRole = 'teacher' | 'student';

export type QuestionType = 
  | 'short_answer' 
  | 'paragraph' 
  | 'multiple_choice' 
  | 'checkbox' 
  | 'dropdown' 
  | 'file_upload' 
  | 'linear_scale' 
  | 'rating' 
  | 'mc_grid' 
  | 'checkbox_grid' 
  | 'date' 
  | 'time';

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  options?: string[]; // For MC, Checkbox, Dropdown
  correctAnswer?: any; // String for most, Array for Checkbox, Object for Grids
  gridRows?: string[]; // For Grids
  gridCols?: string[]; // For Grids
  minLabel?: string; // For Linear Scale
  maxLabel?: string; // For Linear Scale
  minValue?: number;
  maxValue?: number;
}

export interface Exam {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  duration: number;
  questions: Question[];
  sessionCode: string;
}

export interface StudentInfo {
  name: string;
  email: string;
  sessionCode: string;
}

export interface ExamResult {
  score: number;
  totalQuestions: number;
  correctAnswers: string[];
  rank: number;
  cheatingDetected: boolean;
}
