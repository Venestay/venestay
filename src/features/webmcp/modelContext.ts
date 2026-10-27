import { WebMCPModelContext, WebMCPToolDefinition } from './types';

class WebMCPRegistry implements WebMCPModelContext {
  private tools = new Map<string, WebMCPToolDefinition>();

  public registerTool<TArgs = Record<string, unknown>, TResult = unknown>(
    tool: WebMCPToolDefinition<TArgs, TResult>
  ): void {
    if (!tool.name) {
      throw new Error('[WebMCP] Tool name is required');
    }
    this.tools.set(tool.name, tool as unknown as WebMCPToolDefinition);
  }

  public getTools(): WebMCPToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public getTool(name: string): WebMCPToolDefinition | undefined {
    return this.tools.get(name);
  }

  public async executeTool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`[WebMCP] Tool '${name}' not found. Available tools: ${Array.from(this.tools.keys()).join(', ')}`);
    }
    return await tool.execute(args);
  }
}

export const createModelContext = (): WebMCPModelContext => {
  return new WebMCPRegistry();
};

export const attachModelContextToWindow = (context: WebMCPModelContext): void => {
  if (typeof window !== 'undefined') {
    if (!window.modelContext) {
      window.modelContext = context;
    }
  }
};
