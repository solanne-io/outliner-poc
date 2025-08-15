import type { Block } from '../types/block';

export const generateId = (): string => {
  return `block-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

export const createBlock = (content: string = '', parent?: string): Block => {
  return {
    id: generateId(),
    content,
    children: [],
    isCollapsed: false,
    parent,
  };
};

export const findBlock = (blocks: Record<string, Block>, id: string): Block | undefined => {
  return blocks[id];
};

export const findParent = (blocks: Record<string, Block>, childId: string): Block | undefined => {
  const child = blocks[childId];
  if (!child?.parent) return undefined;
  return blocks[child.parent];
};

export const getSiblings = (blocks: Record<string, Block>, blockId: string, rootIds: string[]): string[] => {
  const block = blocks[blockId];
  if (!block) return [];
  
  if (!block.parent) {
    return rootIds;
  }
  
  const parent = blocks[block.parent];
  return parent ? parent.children : [];
};

export const getBlockIndex = (blocks: Record<string, Block>, blockId: string, rootIds: string[]): number => {
  const siblings = getSiblings(blocks, blockId, rootIds);
  return siblings.indexOf(blockId);
};

export const flattenBlocks = (blocks: Record<string, Block>, rootIds: string[]): string[] => {
  const result: string[] = [];
  
  const traverse = (ids: string[]) => {
    for (const id of ids) {
      const block = blocks[id];
      if (!block) continue;
      
      result.push(id);
      if (!block.isCollapsed && block.children.length > 0) {
        traverse(block.children);
      }
    }
  };
  
  traverse(rootIds);
  return result;
};