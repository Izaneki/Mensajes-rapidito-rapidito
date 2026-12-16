export interface QuickMessage {
  id: string;
  shortcut: string; // The command name without leading slashes, e.g. "saludo"
  content: string;
  createdAt: number;
  updatedAt: number;
}
