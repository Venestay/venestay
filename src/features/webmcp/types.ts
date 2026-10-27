export interface WebMCPToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  required?: boolean;
  properties?: Record<string, unknown>;
}

export interface WebMCPToolParametersSchema<TArgs = Record<string, unknown>> {
  type: 'object';
  properties: {
    [K in keyof TArgs]?: WebMCPToolParameter;
  };
  required?: (keyof TArgs)[];
}

export interface WebMCPToolDefinition<TArgs = Record<string, unknown>, TResult = unknown> {
  name: string;
  description: string;
  parameters: WebMCPToolParametersSchema<TArgs>;
  execute: (args: TArgs) => Promise<TResult> | TResult;
}

export interface WebMCPQuoteResult {
  pricePerNight: number;
  nights: number;
  subtotal: number;
  custody20: number; // 20% garantía VeneStay
  hostDirect80: number; // 80% directo al anfitrión en check-in
  currency: string;
}

export interface WebMCPModelContext {
  registerTool: <TArgs = Record<string, unknown>, TResult = unknown>(
    tool: WebMCPToolDefinition<TArgs, TResult>
  ) => void;
  getTools: () => WebMCPToolDefinition[];
  getTool: (name: string) => WebMCPToolDefinition | undefined;
  executeTool: (name: string, args?: Record<string, unknown>) => Promise<unknown>;
}

declare global {
  interface Window {
    modelContext?: WebMCPModelContext;
  }
}
