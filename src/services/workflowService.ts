import { supabase } from '@/lib/supabase';
import type { FlowEdge, FlowNode } from '@/types/flow';
import type { WorkflowRecord, WorkflowViewport } from '@/types/workflow';
import {
  generateUuid,
  isLikelyNetworkError,
  isValidUuid,
  parseCloudWorkflowRow,
  toWorkflowWritePayload,
  type CloudWorkflowRecord,
  type CloudWorkflowRow,
} from '@/utils/cloudSync';
import { DEFAULT_VIEWPORT } from '@/utils/workflowSchema';

export type WorkflowServiceErrorCode =
  | 'unconfigured'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'invalid'
  | 'network'
  | 'error';

export type WorkflowServiceResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: WorkflowServiceErrorCode;
      error: string;
      serverWorkflow?: CloudWorkflowRecord;
    };

function classifySupabaseError(message: string): WorkflowServiceErrorCode {
  if (isLikelyNetworkError(message)) return 'network';
  const lower = message.toLowerCase();
  if (lower.includes('jwt') || lower.includes('not authenticated')) {
    return 'unauthorized';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'forbidden';
  }
  return 'error';
}

const WORKFLOW_COLUMNS =
  'id, user_id, name, description, nodes, edges, viewport, schema_version, created_at, updated_at';

export interface CreateWorkflowInput {
  name: string;
  description?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  viewport?: WorkflowViewport;
}

export interface UpdateWorkflowInput {
  name: string;
  description?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: WorkflowViewport;
}

export const workflowService = {
  async listWorkflows(
    userId: string
  ): Promise<WorkflowServiceResult<CloudWorkflowRecord[]>> {
    if (!supabase) {
      return {
        ok: false,
        code: 'unconfigured',
        error: 'Supabase is not configured.',
      };
    }

    const { data, error } = await supabase
      .from('workflows')
      .select(WORKFLOW_COLUMNS)
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      return {
        ok: false,
        code: classifySupabaseError(error.message),
        error:
          classifySupabaseError(error.message) === 'network'
            ? 'Network error while loading workflows. Please check your connection and retry.'
            : 'Could not load workflows from Supabase.',
      };
    }

    const parsedList: CloudWorkflowRecord[] = [];
    for (const row of (data ?? []) as CloudWorkflowRow[]) {
      if (row.user_id !== userId) continue;
      const parsed = parseCloudWorkflowRow(row);
      if (parsed.ok) {
        parsedList.push(parsed.workflow);
      }
    }

    return { ok: true, data: parsedList };
  },

  async getWorkflowById(
    workflowId: string,
    userId: string
  ): Promise<WorkflowServiceResult<CloudWorkflowRecord>> {
    if (!supabase) {
      return {
        ok: false,
        code: 'unconfigured',
        error: 'Supabase is not configured.',
      };
    }

    if (!isValidUuid(workflowId)) {
      return {
        ok: false,
        code: 'not_found',
        error: 'Invalid workflow ID.',
      };
    }

    const { data, error } = await supabase
      .from('workflows')
      .select(WORKFLOW_COLUMNS)
      .eq('id', workflowId)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        code: classifySupabaseError(error.message),
        error:
          classifySupabaseError(error.message) === 'network'
            ? 'Network error while loading workflow.'
            : 'Could not load this workflow.',
      };
    }

    if (!data) {
      return {
        ok: false,
        code: 'not_found',
        error: 'This workflow does not exist or you do not have access to it.',
      };
    }

    const row = data as CloudWorkflowRow;
    if (row.user_id !== userId) {
      return {
        ok: false,
        code: 'forbidden',
        error: 'You do not have permission to open this workflow.',
      };
    }

    const parsed = parseCloudWorkflowRow(row);
    if (!parsed.ok) {
      return {
        ok: false,
        code: 'invalid',
        error: `Retrieved workflow failed validation: ${parsed.error}`,
      };
    }

    return { ok: true, data: parsed.workflow };
  },

  async createWorkflow(
    userId: string,
    input: CreateWorkflowInput
  ): Promise<WorkflowServiceResult<CloudWorkflowRecord>> {
    if (!supabase) {
      return {
        ok: false,
        code: 'unconfigured',
        error: 'Supabase is not configured.',
      };
    }

    const id = generateUuid();
    const payload = toWorkflowWritePayload({
      name: input.name,
      description: input.description,
      nodes: input.nodes ?? [],
      edges: input.edges ?? [],
      viewport: input.viewport ?? DEFAULT_VIEWPORT,
    });

    const { data, error } = await supabase
      .from('workflows')
      .insert({
        id,
        user_id: userId,
        ...payload,
      })
      .select(WORKFLOW_COLUMNS)
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Insert failed.';
      return {
        ok: false,
        code: classifySupabaseError(msg),
        error:
          classifySupabaseError(msg) === 'network'
            ? 'Network error while creating workflow.'
            : 'Could not create workflow in Supabase.',
      };
    }

    const parsed = parseCloudWorkflowRow(data as CloudWorkflowRow);
    if (!parsed.ok) {
      return {
        ok: false,
        code: 'invalid',
        error: parsed.error,
      };
    }

    return { ok: true, data: parsed.workflow };
  },

  /**
   * Optimistic-concurrency update.
   * When `expectedUpdatedAt` is provided, updates only if the remote row's updated_at
   * matches — preventing silent overwrites across multiple devices or browser tabs.
   */
  async updateWorkflow(
    workflowId: string,
    userId: string,
    input: UpdateWorkflowInput,
    expectedUpdatedAt?: string | null
  ): Promise<WorkflowServiceResult<CloudWorkflowRecord>> {
    if (!supabase) {
      return {
        ok: false,
        code: 'unconfigured',
        error: 'Supabase is not configured.',
      };
    }

    const payload = toWorkflowWritePayload(input);
    let query = supabase
      .from('workflows')
      .update(payload)
      .eq('id', workflowId)
      .eq('user_id', userId);

    if (expectedUpdatedAt) {
      query = query.eq('updated_at', expectedUpdatedAt);
    }

    const { data, error } = await query.select(WORKFLOW_COLUMNS);

    if (error) {
      const code = classifySupabaseError(error.message);
      return {
        ok: false,
        code,
        error:
          code === 'network'
            ? 'Network error while saving. Your local changes are still open — retry when online.'
            : 'Failed to save workflow to the cloud.',
      };
    }

    const rows = (data ?? []) as CloudWorkflowRow[];
    if (rows.length === 0) {
      // Check whether the row was modified on another device or deleted
      const latest = await this.getWorkflowById(workflowId, userId);
      if (latest.ok) {
        return {
          ok: false,
          code: 'conflict',
          error:
            'This workflow was modified in another tab or device. Choose whether to load the latest version or overwrite it.',
          serverWorkflow: latest.data,
        };
      }
      return {
        ok: false,
        code: latest.code === 'forbidden' ? 'forbidden' : 'not_found',
        error:
          latest.code === 'forbidden'
            ? 'You do not have permission to edit this workflow.'
            : 'This workflow was deleted on another device.',
      };
    }

    const parsed = parseCloudWorkflowRow(rows[0]);
    if (!parsed.ok) {
      return { ok: false, code: 'invalid', error: parsed.error };
    }

    return { ok: true, data: parsed.workflow };
  },

  async renameWorkflow(
    workflowId: string,
    userId: string,
    name: string
  ): Promise<WorkflowServiceResult<CloudWorkflowRecord>> {
    if (!supabase) {
      return {
        ok: false,
        code: 'unconfigured',
        error: 'Supabase is not configured.',
      };
    }

    const trimmed = name.trim() || 'Untitled Workflow';
    const { data, error } = await supabase
      .from('workflows')
      .update({ name: trimmed.slice(0, 120) })
      .eq('id', workflowId)
      .eq('user_id', userId)
      .select(WORKFLOW_COLUMNS)
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Rename failed.';
      return {
        ok: false,
        code: classifySupabaseError(msg),
        error: 'Could not rename workflow.',
      };
    }

    const parsed = parseCloudWorkflowRow(data as CloudWorkflowRow);
    if (!parsed.ok) {
      return { ok: false, code: 'invalid', error: parsed.error };
    }

    return { ok: true, data: parsed.workflow };
  },

  async duplicateWorkflow(
    source: CloudWorkflowRecord,
    userId: string
  ): Promise<WorkflowServiceResult<CloudWorkflowRecord>> {
    const baseName = source.name.endsWith(' (Copy)')
      ? source.name
      : `${source.name} (Copy)`;
    return this.createWorkflow(userId, {
      name: baseName,
      description: source.description,
      nodes: source.nodes,
      edges: source.edges,
      viewport: source.viewport,
    });
  },

  async deleteWorkflow(
    workflowId: string,
    userId: string
  ): Promise<WorkflowServiceResult<void>> {
    if (!supabase) {
      return {
        ok: false,
        code: 'unconfigured',
        error: 'Supabase is not configured.',
      };
    }

    const { error } = await supabase
      .from('workflows')
      .delete()
      .eq('id', workflowId)
      .eq('user_id', userId);

    if (error) {
      return {
        ok: false,
        code: classifySupabaseError(error.message),
        error: 'Could not delete workflow.',
      };
    }

    return { ok: true, data: undefined };
  },

  async importGuestWorkflows(
    userId: string,
    guestWorkflows: WorkflowRecord[]
  ): Promise<{
    imported: Array<{ guestId: string; cloudWorkflow: CloudWorkflowRecord }>;
    failed: Array<{ guestId: string; name: string; error: string }>;
  }> {
    const imported: Array<{
      guestId: string;
      cloudWorkflow: CloudWorkflowRecord;
    }> = [];
    const failed: Array<{ guestId: string; name: string; error: string }> = [];

    for (const wf of guestWorkflows) {
      const result = await this.createWorkflow(userId, {
        name: wf.name,
        nodes: wf.nodes,
        edges: wf.edges,
        viewport: wf.viewport,
      });

      if (result.ok) {
        imported.push({ guestId: wf.id, cloudWorkflow: result.data });
      } else {
        failed.push({ guestId: wf.id, name: wf.name, error: result.error });
      }
    }

    return { imported, failed };
  },
};
