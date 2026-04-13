import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Star, FileUp } from 'lucide-react';
import { Question } from '@/src/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface QuestionCardProps {
  question: Question;
  index: number;
  total: number;
  selectedAnswer?: any;
  onSelectAnswer: (answer: any) => void;
}

export function QuestionCard({ question, index, total, selectedAnswer, onSelectAnswer }: QuestionCardProps) {
  const renderInput = () => {
    switch (question.type) {
      case 'short_answer':
        return (
          <Input 
            value={selectedAnswer || ''} 
            onChange={(e) => onSelectAnswer(e.target.value)} 
            placeholder="Your answer..." 
            className="text-lg"
          />
        );

      case 'paragraph':
        return (
          <Textarea 
            value={selectedAnswer || ''} 
            onChange={(e) => onSelectAnswer(e.target.value)} 
            placeholder="Your long answer..." 
            className="min-h-[150px] text-lg"
          />
        );

      case 'multiple_choice':
        return (
          <RadioGroup
            value={selectedAnswer}
            onValueChange={onSelectAnswer}
            className="space-y-3"
          >
            {question.options?.map((option, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center space-x-3 p-4 rounded-xl border-2 transition-all cursor-pointer hover:bg-accent/50",
                  selectedAnswer === option ? 'border-primary bg-primary/5' : 'border-transparent bg-muted/30'
                )}
                onClick={() => onSelectAnswer(option)}
              >
                <RadioGroupItem value={option} id={`q-${index}-opt-${i}`} className="sr-only" />
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm",
                  selectedAnswer === option ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                )}>
                  {String.fromCharCode(65 + i)}
                </div>
                <Label htmlFor={`q-${index}-opt-${i}`} className="flex-grow cursor-pointer text-base font-medium">
                  {option}
                </Label>
              </div>
            ))}
          </RadioGroup>
        );

      case 'checkbox':
        const currentAnswers = Array.isArray(selectedAnswer) ? selectedAnswer : [];
        return (
          <div className="space-y-3">
            {question.options?.map((option, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center space-x-3 p-4 rounded-xl border-2 transition-all cursor-pointer hover:bg-accent/50",
                  currentAnswers.includes(option) ? 'border-primary bg-primary/5' : 'border-transparent bg-muted/30'
                )}
                onClick={() => {
                  const next = currentAnswers.includes(option)
                    ? currentAnswers.filter(a => a !== option)
                    : [...currentAnswers, option];
                  onSelectAnswer(next);
                }}
              >
                <Checkbox checked={currentAnswers.includes(option)} id={`q-${index}-chk-${i}`} />
                <Label htmlFor={`q-${index}-chk-${i}`} className="flex-grow cursor-pointer text-base font-medium">
                  {option}
                </Label>
              </div>
            ))}
          </div>
        );

      case 'dropdown':
        return (
          <Select value={selectedAnswer} onValueChange={onSelectAnswer}>
            <SelectTrigger className="w-full h-12 text-lg">
              <SelectValue placeholder="Choose an option" />
            </SelectTrigger>
            <SelectContent>
              {question.options?.map((option, i) => (
                <SelectItem key={i} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'linear_scale':
        return (
          <div className="space-y-6 py-4">
            <div className="flex justify-between text-sm font-bold text-muted-foreground uppercase tracking-widest">
              <span>{question.minLabel || 'Poor'}</span>
              <span>{question.maxLabel || 'Excellent'}</span>
            </div>
            <Slider
              value={[selectedAnswer || 5]}
              onValueChange={(val) => onSelectAnswer(val[0])}
              max={10}
              step={1}
              className="py-4"
            />
            <div className="text-center font-black text-4xl text-primary">
              {selectedAnswer || 5}
            </div>
          </div>
        );

      case 'rating':
        return (
          <div className="flex justify-center gap-4 py-6">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={() => onSelectAnswer(star)}
                className="transition-transform hover:scale-125 focus:outline-none"
              >
                <Star
                  className={cn(
                    "h-12 w-12 transition-colors",
                    (selectedAnswer || 0) >= star ? "fill-yellow-400 text-yellow-400" : "text-muted"
                  )}
                />
              </button>
            ))}
          </div>
        );

      case 'date':
        return <Input type="date" value={selectedAnswer || ''} onChange={(e) => onSelectAnswer(e.target.value)} className="h-12 text-lg" />;

      case 'time':
        return <Input type="time" value={selectedAnswer || ''} onChange={(e) => onSelectAnswer(e.target.value)} className="h-12 text-lg" />;

      case 'mc_grid':
      case 'checkbox_grid':
        return (
          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50">
                  <th className="p-3 text-left border-b"></th>
                  {question.gridCols?.map((col, i) => (
                    <th key={i} className="p-3 text-center border-b font-bold">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {question.gridRows?.map((row, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="p-3 font-medium bg-muted/20">{row}</td>
                    {question.gridCols?.map((col, j) => {
                      const isChecked = question.type === 'mc_grid' 
                        ? selectedAnswer?.[row] === col
                        : selectedAnswer?.[row]?.includes(col);
                      
                      return (
                        <td key={j} className="p-3 text-center">
                          {question.type === 'mc_grid' ? (
                            <RadioGroup
                              value={selectedAnswer?.[row]}
                              onValueChange={(val) => {
                                onSelectAnswer({ ...selectedAnswer, [row]: val });
                              }}
                              className="flex justify-center"
                            >
                              <RadioGroupItem value={col} id={`grid-${i}-${j}`} />
                            </RadioGroup>
                          ) : (
                            <div className="flex justify-center">
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={(checked) => {
                                  const current = selectedAnswer?.[row] || [];
                                  const next = checked 
                                    ? [...current, col]
                                    : current.filter((c: string) => c !== col);
                                  onSelectAnswer({ ...selectedAnswer, [row]: next });
                                }}
                              />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'file_upload':
        return (
          <div className="border-2 border-dashed rounded-2xl p-12 text-center space-y-4 hover:bg-muted/50 transition-colors cursor-pointer">
            <div className="bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto">
              <FileUp className="h-8 w-8 text-primary" />
            </div>
            <div>
              <p className="font-bold text-lg">Click to upload file</p>
              <p className="text-sm text-muted-foreground">Maximum file size: 10MB</p>
            </div>
            {selectedAnswer && (
              <div className="bg-green-50 text-green-700 p-2 rounded-lg text-sm font-medium">
                File uploaded: {selectedAnswer}
              </div>
            )}
            <input 
              type="file" 
              className="hidden" 
              id="file-upload" 
              onChange={(e) => onSelectAnswer(e.target.files?.[0]?.name)} 
            />
            <Button variant="outline" onClick={() => document.getElementById('file-upload')?.click()}>
              Select File
            </Button>
          </div>
        );

      default:
        return <p className="text-muted-foreground italic">Input type not yet supported.</p>;
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto shadow-lg border-primary/10">
      <CardHeader className="space-y-1">
        <div className="flex justify-between items-center text-sm text-muted-foreground mb-2">
          <span className="font-medium uppercase tracking-wider">Question {index + 1} of {total}</span>
        </div>
        <CardTitle className="text-xl font-semibold leading-tight">{question.text}</CardTitle>
      </CardHeader>
      <CardContent>
        {renderInput()}
      </CardContent>
    </Card>
  );
}
