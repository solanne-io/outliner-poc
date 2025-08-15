import React, { useRef, useEffect } from 'react';
import type { KeyboardEvent } from 'react';
import type { Block } from '../types/block';
import './BlockComponent.css';

interface BlockComponentProps {
  block: Block;
  blocks: Record<string, Block>;
  depth: number;
  isFocused: boolean;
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
  blockRef: (el: HTMLDivElement | null) => void;
}

export const BlockComponent: React.FC<BlockComponentProps> = ({
  block,
  blocks,
  depth,
  isFocused,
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
  blockRef,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasChildren = block.children.length > 0;

  useEffect(() => {
    if (isFocused && contentRef.current) {
      contentRef.current.focus();
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(contentRef.current);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [isFocused]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const content = contentRef.current?.textContent || '';

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) {
        onCreateChild(block.id);
      } else {
        onCreateAfter(block.id);
      }
    } else if (e.key === 'Backspace' && content === '') {
      e.preventDefault();
      onDelete(block.id);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        onOutdent(block.id);
      } else {
        onIndent(block.id);
      }
    } else if (e.key === 'ArrowUp') {
      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);
      if (range?.startOffset === 0) {
        e.preventDefault();
        onMoveFocusUp();
      }
    } else if (e.key === 'ArrowDown') {
      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);
      const textLength = contentRef.current?.textContent?.length || 0;
      if (range?.endOffset === textLength) {
        e.preventDefault();
        onMoveFocusDown();
      }
    }
  };

  const handleInput = () => {
    const content = contentRef.current?.textContent || '';
    onUpdate(block.id, content);
  };

  const handleBulletClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasChildren) {
      onToggleCollapse(block.id);
    }
  };

  return (
    <div className="block-container" style={{ paddingLeft: `${depth * 24}px` }}>
      <div className="block-content-wrapper">
        <div
          className={`block-bullet ${hasChildren ? 'has-children' : ''} ${block.isCollapsed ? 'collapsed' : ''}`}
          onClick={handleBulletClick}
        >
          {hasChildren ? (block.isCollapsed ? '▶' : '▼') : '•'}
        </div>
        <div
          ref={(el) => {
            contentRef.current = el;
            blockRef(el);
          }}
          className="block-content"
          contentEditable
          suppressContentEditableWarning
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          onFocus={() => onFocus(block.id)}
          data-placeholder="Type something..."
        >
          {block.content}
        </div>
      </div>
      {!block.isCollapsed && block.children.map(childId => {
        const childBlock = blocks[childId];
        if (!childBlock) return null;
        return (
          <BlockComponent
            key={childBlock.id}
            block={childBlock}
            blocks={blocks}
            depth={depth + 1}
            isFocused={false}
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
            blockRef={() => {}}
          />
        );
      })}
    </div>
  );
};