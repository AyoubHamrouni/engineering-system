export type ModelRequest = { model: string; prompt: string };
export interface ModelClient {
  complete(req: ModelRequest): Promise<string>;
}
