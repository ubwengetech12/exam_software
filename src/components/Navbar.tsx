import { GraduationCap, User, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserRole } from '@/src/types';

interface NavbarProps {
  role: UserRole;
  onSwitchRole: () => void;
  onLogout?: () => void;
  userName?: string;
}

export function Navbar({ role, onSwitchRole, onLogout, userName }: NavbarProps) {
  return (
    <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-8 w-8 text-primary" />
          <span className="font-bold text-xl tracking-tight text-primary">RMI & <span className="text-accent">Mifotra digital exam</span></span>
        </div>

        <div className="flex items-center gap-4">
          {userName && (
            <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground mr-4">
              <User className="h-4 w-4" />
              <span>{userName}</span>
            </div>
          )}
          
          <Button variant="outline" size="sm" onClick={onSwitchRole}>
            Switch to {role === 'teacher' ? 'Student' : 'Teacher'}
          </Button>

          {onLogout && (
            <Button variant="ghost" size="icon" onClick={onLogout} title="Logout">
              <LogOut className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>
    </nav>
  );
}
