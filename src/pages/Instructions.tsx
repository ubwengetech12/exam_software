import { ShieldAlert, AlertTriangle, Eye, MessageSquare, Copy, MonitorOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { motion } from 'motion/react';

interface InstructionsProps {
  examName: string;
  duration: number;
  onStart: () => void;
}

export function Instructions({ examName, duration, onStart }: InstructionsProps) {
  const rules = [
    { icon: <MessageSquare className="h-5 w-5 text-destructive" />, title: "No Talking", desc: "Talking or making noise will be detected by the system." },
    { icon: <Eye className="h-5 w-5 text-destructive" />, title: "No Looking Away", desc: "Keep your eyes on the screen at all times." },
    { icon: <Copy className="h-5 w-5 text-destructive" />, title: "No Copy-Paste", desc: "Clipboard actions are strictly prohibited." },
    { icon: <MonitorOff className="h-5 w-5 text-destructive" />, title: "No Tab Switching", desc: "Switching tabs will trigger an immediate warning." },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4 bg-muted/30">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        <Card className="shadow-2xl border-destructive/20">
          <CardHeader className="text-center border-b bg-destructive/5">
            <div className="mx-auto bg-destructive/10 w-16 h-16 rounded-full flex items-center justify-center mb-2">
              <ShieldAlert className="h-8 w-8 text-destructive" />
            </div>
            <CardTitle className="text-2xl font-bold text-destructive">Examination Rules</CardTitle>
            <CardDescription className="text-base font-medium">
              {examName} • {duration} Minutes
            </CardDescription>
          </CardHeader>
          <CardContent className="py-8 space-y-6">
            <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-3 rounded-lg border border-amber-200">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p className="text-sm font-semibold">This exam is proctored. Any suspicious activity will be recorded.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rules.map((rule, i) => (
                <div key={i} className="flex gap-3 p-4 rounded-xl bg-muted/50 border">
                  <div className="mt-1">{rule.icon}</div>
                  <div>
                    <h4 className="font-bold text-sm">{rule.title}</h4>
                    <p className="text-xs text-muted-foreground">{rule.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-2 text-sm text-muted-foreground">
              <p>• Ensure you have a stable internet connection.</p>
              <p>• Do not refresh the page during the exam.</p>
              <p>• The exam will automatically submit when the timer reaches zero.</p>
            </div>
          </CardContent>
          <CardFooter className="bg-muted/30 border-t p-6">
            <Button onClick={onStart} className="w-full h-14 text-xl font-bold shadow-xl hover:scale-[1.02] transition-transform">
              I Understand, Start Exam
            </Button>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}
