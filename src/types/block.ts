export interface Block {
  id: string;
  content: string;
  children: string[];
  isCollapsed: boolean;
  parent?: string;
}

export interface BlockState {
  blocks: Record<string, Block>;
  rootIds: string[];
}