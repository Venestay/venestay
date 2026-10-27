import { attachModelContextToWindow, createModelContext } from './modelContext';
import { calculateQuoteTool, searchListingsTool } from './tools/listing.tools';
import { WebMCPModelContext } from './types';

export * from './types';
export * from './modelContext';
export * from './tools/listing.tools';

let globalContextInstance: WebMCPModelContext | null = null;

export const initWebMCP = (): WebMCPModelContext => {
  if (!globalContextInstance) {
    globalContextInstance = createModelContext();
    globalContextInstance.registerTool(calculateQuoteTool);
    globalContextInstance.registerTool(searchListingsTool);
    attachModelContextToWindow(globalContextInstance);
  }
  return globalContextInstance;
};
