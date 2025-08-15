import React from 'react';
import { BlockEditor } from './BlockEditor';
import type { Block } from '../types/block';

interface BlockTreeProps {
  block: Block;
  blocks: Record<string, Block>;
  depth: number;
  focusedBlockId: string | null;
  onUpdate: (id: string, content: string) => void;
  onCreateAfter: (id: string) => void;
  onCreateChild: (id: string) => void;
  onDelete: (id: string) => void;
  onIndent: (id: string) => void;
  onOutdent: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onFocus: (id: string) => void;
  onMoveFocusUp: () => void;
  onMoveFocusDown: () => void;
  setBlockRef: (blockId: string, el: HTMLDivElement | null) => void;
}

export const BlockTree: React.FC<BlockTreeProps> = ({
  block,
  blocks,
  depth,
  focusedBlockId,
  onUpdate,
  onCreateAfter,
  onCreateChild,
  onDelete,
  onIndent,
  onOutdent,
  onToggleCollapse,
  onFocus,
  onMoveFocusUp,
  onMoveFocusDown,
  setBlockRef,
}) => {
  return (
    <>
      <BlockEditor
        block={block}
        blocks={blocks}
        depth={depth}
        isFocused={focusedBlockId === block.id}
        onUpdate={onUpdate}
        onCreateAfter={onCreateAfter}
        onCreateChild={onCreateChild}
        onDelete={onDelete}
        onIndent={onIndent}
        onOutdent={onOutdent}
        onToggleCollapse={onToggleCollapse}
        onFocus={onFocus}
        onMoveFocusUp={onMoveFocusUp}
        onMoveFocusDown={onMoveFocusDown}
        blockRef={(el) => setBlockRef(block.id, el)}
      />
      {!block.isCollapsed && block.children.map(childId => {
        const childBlock = blocks[childId];
        if (!childBlock) return null;
        return (
          <BlockTree
            key={childBlock.id}
            block={childBlock}
            blocks={blocks}
            depth={depth + 1}
            focusedBlockId={focusedBlockId}
            onUpdate={onUpdate}
            onCreateAfter={onCreateAfter}
            onCreateChild={onCreateChild}
            onDelete={onDelete}
            onIndent={onIndent}
            onOutdent={onOutdent}
            onToggleCollapse={onToggleCollapse}
            onFocus={onFocus}
            onMoveFocusUp={onMoveFocusUp}
            onMoveFocusDown={onMoveFocusDown}
            setBlockRef={setBlockRef}
          />
        );
      })}
    </>
  );
};