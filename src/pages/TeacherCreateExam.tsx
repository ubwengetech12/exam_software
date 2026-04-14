import React, { useState } from 'react';
import { Plus, Trash2, FileUp, Link as LinkIcon, CheckCircle2, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Question, Exam, QuestionType } from '@/src/types';
import { generateQuestionsFromAI } from '@/src/services/geminiService';
import { motion } from 'motion/react';

interface TeacherCreateExamProps {
  onPublish: (exam: Exam) => void;
}

export function TeacherCreateExam({ onPublish }: TeacherCreateExamProps) {
  const [examName, setExamName]     = useState('');
  const [startTime, setStartTime]   = useState('');
  const [endTime, setEndTime]       = useState('');
  const [duration, setDuration]     = useState(60);
  const [questions, setQuestions]   = useState<Question[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [urlInput, setUrlInput]     = useState('');

  // New Question Form State
  const [qType, setQType]               = useState<QuestionType>('multiple_choice');
  const [newQText, setNewQText]         = useState('');
  const [options, setOptions]           = useState(['', '', '', '']);
  const [gridRows, setGridRows]         = useState(['Row 1', 'Row 2']);
  const [gridCols, setGridCols]         = useState(['Col 1', 'Col 2', 'Col 3']);
  const [correctAnswer, setCorrectAnswer] = useState<any>('');

  const handleAddQuestion = () => {
    if (!newQText) return;

    const newQuestion: Question = {
      id: Math.random().toString(36).substr(2, 9),
      type: qType,
      text: newQText,
      options: ['multiple_choice', 'checkbox', 'dropdown'].includes(qType) ? [...options] : undefined,
      gridRows: ['mc_grid', 'checkbox_grid'].includes(qType) ? [...gridRows] : undefined,
      gridCols: ['mc_grid', 'checkbox_grid'].includes(qType) ? [...gridCols] : undefined,
      correctAnswer,
    };

    setQuestions([...questions, newQuestion]);
    setNewQText('');
    setOptions(['', '', '', '']);
    setCorrectAnswer('');
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions(questions.filter(q => q.id !== id));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      setIsGenerating(true);
      try {
        const newQuestions = await generateQuestionsFromAI({ type: 'pdf', data: content });
        setQuestions(prev => [...prev, ...newQuestions]);
      } catch {
        alert('Failed to generate questions from PDF.');
      } finally {
        setIsGenerating(false);
      }
    };
    reader.readAsText(file);
  };

  const handleAIUrl = async () => {
    if (!urlInput) return;
    setIsGenerating(true);
    try {
      const newQuestions = await generateQuestionsFromAI({ type: 'url', data: urlInput });
      setQuestions(prev => [...prev, ...newQuestions]);
      setUrlInput('');
    } catch {
      alert('Failed to generate questions from URL.');
    } finally {
      setIsGenerating(false);
    }
  };

  // ─── Publish ──────────────────────────────────────────────────────────────
  // We pass the exam data up to App.tsx → handlePublishExam, which calls
  // createExam() on the backend.  The backend generates and returns the real
  // session_code — we do NOT generate it here.
  const handlePublish = () => {
    if (!examName || questions.length === 0) return;

    const exam: Exam = {
      id: '',            // backend will assign the real UUID
      name: examName,
      startTime,
      endTime,
      duration,
      questions,
      sessionCode: '',   // backend will assign the real session code
    };

    onPublish(exam);
  };

  const canPublish = examName.trim() !== '' && questions.length > 0;

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8"
      >
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create New Exam</h1>
          <p className="text-muted-foreground">
            Set up your exam details and questions. The session code will be generated automatically when you publish.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* ── Exam Details sidebar ─────────────────────────────────────────── */}
          <Card className="lg:col-span-1 border-primary/10 h-fit sticky top-24">
            <CardHeader>
              <CardTitle>Exam Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="examName">Exam Name *</Label>
                <Input
                  id="examName"
                  value={examName}
                  onChange={e => setExamName(e.target.value)}
                  placeholder="e.g. Final Physics Exam"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="startTime">Start Time</Label>
                <Input
                  id="startTime"
                  type="datetime-local"
                  value={startTime}
                  onChange={e => setStartTime(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime">End Time</Label>
                <Input
                  id="endTime"
                  type="datetime-local"
                  value={endTime}
                  onChange={e => setEndTime(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration (minutes)</Label>
                <Input
                  id="duration"
                  type="number"
                  value={duration}
                  onChange={e => setDuration(parseInt(e.target.value) || 60)}
                />
              </div>

              {/* Info box — no Generate button anymore */}
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-sm text-muted-foreground">
                🔑 A unique session code will be created automatically when you click <strong>Publish Exam</strong>. Share it with your students.
              </div>
            </CardContent>
          </Card>

          {/* ── Questions area ───────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-6">
            {/* AI Generator */}
            <Card className="border-primary/10 bg-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" /> Smart Question Generator
                </CardTitle>
                <CardDescription>Upload a PDF or provide a URL to automatically generate questions.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1 space-y-2">
                    <Label>Document Upload</Label>
                    <div className="relative">
                      <Input
                        type="file"
                        accept=".pdf,.txt"
                        className="hidden"
                        id="smart-pdf-upload"
                        onChange={handleFileUpload}
                      />
                      <Button
                        variant="outline"
                        className="w-full gap-2 border-primary/20"
                        onClick={() => document.getElementById('smart-pdf-upload')?.click()}
                        disabled={isGenerating}
                      >
                        <FileUp className="h-4 w-4" />
                        {isGenerating ? 'Processing...' : 'Upload PDF'}
                      </Button>
                    </div>
                  </div>
                  <div className="flex-1 space-y-2">
                    <Label>Web Content Link</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://example.com/topic"
                        value={urlInput}
                        onChange={e => setUrlInput(e.target.value)}
                        className="border-primary/20"
                      />
                      <Button
                        variant="outline"
                        className="border-primary/20"
                        onClick={handleAIUrl}
                        disabled={isGenerating || !urlInput}
                      >
                        {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LinkIcon className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Manual Question Creation */}
            <Card className="border-primary/10">
              <CardHeader>
                <CardTitle>Manual Question Creation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Question Type</Label>
                    <Select value={qType} onValueChange={(val: QuestionType) => setQType(val)}>
                      <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
                        <SelectItem value="checkbox">Checkbox</SelectItem>
                        <SelectItem value="short_answer">Short Answer</SelectItem>
                        <SelectItem value="paragraph">Paragraph</SelectItem>
                        <SelectItem value="dropdown">Dropdown</SelectItem>
                        <SelectItem value="linear_scale">Linear Scale</SelectItem>
                        <SelectItem value="rating">Rating</SelectItem>
                        <SelectItem value="mc_grid">Multiple Choice Grid</SelectItem>
                        <SelectItem value="checkbox_grid">Checkbox Grid</SelectItem>
                        <SelectItem value="date">Date</SelectItem>
                        <SelectItem value="time">Time</SelectItem>
                        <SelectItem value="file_upload">File Upload</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Question Text</Label>
                    <Input
                      value={newQText}
                      onChange={e => setNewQText(e.target.value)}
                      placeholder="Enter question..."
                    />
                  </div>
                </div>

                {/* Grid config */}
                {['mc_grid', 'checkbox_grid'].includes(qType) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-muted/30 rounded-xl">
                    <div className="space-y-3">
                      <Label className="font-bold">Rows (Questions)</Label>
                      {gridRows.map((row, i) => (
                        <div key={i} className="flex gap-2">
                          <Input
                            value={row}
                            onChange={e => {
                              const next = [...gridRows];
                              next[i] = e.target.value;
                              setGridRows(next);
                            }}
                          />
                          <Button variant="ghost" size="icon" onClick={() => setGridRows(gridRows.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" className="w-full" onClick={() => setGridRows([...gridRows, `Row ${gridRows.length + 1}`])}>
                        Add Row
                      </Button>
                    </div>
                    <div className="space-y-3">
                      <Label className="font-bold">Columns (Options)</Label>
                      {gridCols.map((col, i) => (
                        <div key={i} className="flex gap-2">
                          <Input
                            value={col}
                            onChange={e => {
                              const next = [...gridCols];
                              next[i] = e.target.value;
                              setGridCols(next);
                            }}
                          />
                          <Button variant="ghost" size="icon" onClick={() => setGridCols(gridCols.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" className="w-full" onClick={() => setGridCols([...gridCols, `Col ${gridCols.length + 1}`])}>
                        Add Column
                      </Button>
                    </div>
                  </div>
                )}

                {/* Options for MC / checkbox / dropdown */}
                {['multiple_choice', 'checkbox', 'dropdown'].includes(qType) && (
                  <div className="space-y-4">
                    <Label>Options</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {options.map((opt, i) => (
                        <div key={i} className="flex gap-2">
                          <Input
                            value={opt}
                            onChange={e => {
                              const newOpts = [...options];
                              newOpts[i] = e.target.value;
                              setOptions(newOpts);
                            }}
                            placeholder={`Option ${i + 1}`}
                          />
                          {qType === 'multiple_choice' && (
                            <Button
                              variant={correctAnswer === opt && opt !== '' ? 'default' : 'outline'}
                              size="icon"
                              onClick={() => setCorrectAnswer(opt)}
                              title="Mark as correct answer"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Button className="w-full gap-2" onClick={handleAddQuestion} disabled={!newQText}>
                  <Plus className="h-4 w-4" /> Add Question
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Questions List */}
        {questions.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              Questions List
              <Badge variant="outline">{questions.length}</Badge>
            </h2>
            <div className="space-y-3">
              {questions.map((q, idx) => (
                <Card key={q.id} className="group hover:border-primary/50 transition-colors">
                  <CardContent className="p-4 flex justify-between items-center">
                    <div className="flex gap-4 items-start">
                      <span className="font-bold text-primary bg-primary/10 w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-medium">{q.text}</p>
                        <Badge variant="secondary" className="mt-1">{q.type.replace(/_/g, ' ')}</Badge>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => handleRemoveQuestion(q.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Publish */}
        <div className="flex justify-end pt-8">
          <Button
            size="lg"
            className="px-12 font-bold text-lg shadow-xl"
            onClick={handlePublish}
            disabled={!canPublish}
          >
            Publish Exam
          </Button>
        </div>
      </motion.div>
    </div>
  );
}