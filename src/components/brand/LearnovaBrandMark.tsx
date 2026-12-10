import { BookOpen, Sparkles } from 'lucide-react';

interface LearnovaBrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
}

export function LearnovaBrandMark({ size = 'md' }: LearnovaBrandMarkProps) {
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 22 : 18;
  const sparkSize = size === 'sm' ? 9 : size === 'lg' ? 13 : 11;

  return (
    <span className={`ln-logo-mark ln-logo-${size}`} aria-hidden="true">
      <BookOpen size={iconSize} className="ln-logo-book" />
      <Sparkles size={sparkSize} className="ln-logo-spark" />
    </span>
  );
}
