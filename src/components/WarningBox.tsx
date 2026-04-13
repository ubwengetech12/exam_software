import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { motion, AnimatePresence } from 'motion/react';

interface WarningBoxProps {
  message: string;
  count: number;
  max: number;
}

export function WarningBox({ message, count, max }: WarningBoxProps) {
  if (count === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="fixed top-20 right-4 z-50 w-80"
      >
        <Alert variant="destructive" className="shadow-2xl border-2">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="font-bold">Proctoring Warning ({count}/{max})</AlertTitle>
          <AlertDescription className="mt-1">
            {message}
            <div className="mt-2 h-1.5 w-full bg-destructive/20 rounded-full overflow-hidden">
              <div 
                className="h-full bg-destructive transition-all duration-300" 
                style={{ width: `${(count / max) * 100}%` }}
              />
            </div>
          </AlertDescription>
        </Alert>
      </motion.div>
    </AnimatePresence>
  );
}
