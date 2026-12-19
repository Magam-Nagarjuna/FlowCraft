import type { NodeTypes } from '@xyflow/react';
import { DatabaseNode } from '@/components/nodes/DatabaseNode';
import { DecisionNode } from '@/components/nodes/DecisionNode';
import { EndNode } from '@/components/nodes/EndNode';
import { InputOutputNode } from '@/components/nodes/InputOutputNode';
import { ProcessNode } from '@/components/nodes/ProcessNode';
import { StartNode } from '@/components/nodes/StartNode';
import { TextNoteNode } from '@/components/nodes/TextNoteNode';

export const FLOW_NODE_TYPES: NodeTypes = {
  start: StartNode,
  end: EndNode,
  process: ProcessNode,
  decision: DecisionNode,
  io: InputOutputNode,
  database: DatabaseNode,
  note: TextNoteNode,
};
