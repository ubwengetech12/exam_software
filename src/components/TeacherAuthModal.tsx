import { useState } from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card, CardContent, CardHeader,
  CardTitle, CardDescription, CardFooter
} from '@/components/ui/card';
import { motion } from 'motion/react';

const TEACHER_PASSWORD = 'test123';

interface TeacherAuthModalProps {
  onSuccess: () => void;
}

export function TeacherAuthModal({ onSuccess }: TeacherAuthModalProps) {
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const handle = async () => {
    setError('');
    if (!password) {
      setError('Please enter the teacher password.');
      return;
    }

    setLoading(true);
    await new Promise(r => setTimeout(r, 400));

    if (password !== TEACHER_PASSWORD) {
      setError('Incorrect password. Please try again.');
      setLoading(false);
      return;
    }

    localStorage.setItem('rmi_token', 'local-teacher-token');
    localStorage.setItem('rmi_user', JSON.stringify({
      id:   'teacher-felix-001',
      name: 'Teacher',
      role: 'teacher',
    }));

    setLoading(false);
    onSuccess();
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4 bg-muted/30">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm"
      >
        <Card className="shadow-2xl border-primary/10">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-2">
              <ShieldCheck className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">Teacher Portal</CardTitle>
            <CardDescription>
              Enter the teacher password to continue.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="bg-destructive/10 text-destructive text-sm px-4 py-2 rounded-lg border border-destructive/20 font-medium">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="t-password">Password</Label>
              <Input
                id="t-password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                onKeyDown={e => e.key === 'Enter' && handle()}
                autoComplete="current-password"
                autoFocus
              />
            </div>
          </CardContent>

          <CardFooter>
            <Button
              onClick={handle}
              disabled={loading}
              className="w-full h-12 text-base font-bold gap-2"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Checking...
                </span>
              ) : (
                <><LogIn className="h-4 w-4" /> Enter</>
              )}
            </Button>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}