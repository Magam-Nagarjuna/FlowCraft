import {
  ArrowLeftRight,
  Database,
  Diamond,
  Flag,
  Play,
  Square,
  StickyNote,
  type LucideProps,
} from 'lucide-react';
import type { FlowNodeType } from '@/types/flow';

interface NodeIconProps extends LucideProps {
  nodeType: FlowNodeType;
}

export function NodeIcon({ nodeType, ...props }: NodeIconProps) {
  switch (nodeType) {
    case 'start':
      return <Play {...props} />;
    case 'end':
      return <Flag {...props} />;
    case 'process':
      return <Square {...props} />;
    case 'decision':
      return <Diamond {...props} />;
    case 'io':
      return <ArrowLeftRight {...props} />;
    case 'database':
      return <Database {...props} />;
    case 'note':
      return <StickyNote {...props} />;
  }
}
