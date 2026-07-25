import React, { useRef, useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Block } from '../types/block';
import './BlockEditor.css';

interface BlockEditorProps {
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

export const BlockEditor: React.FC<BlockEditorProps> = ({
  block,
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
  const [isEditing, setIsEditing] = useState(false);
  const hasChildren = block.children.length > 0;
  const lastValueRef = useRef(block.content);

  useEffect(() => {
    if (isFocused && contentRef.current && !isEditing) {
      contentRef.current.focus();
    }
  }, [isFocused, isEditing]);

  useEffect(() => {
    if (contentRef.current && contentRef.current.textContent !== block.content && !isEditing) {
      contentRef.current.textContent = block.content;
    }
  }, [block.content, isEditing]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const content = contentRef.current?.textContent || '';

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) {
        onCreateChild(block.id);
      } else {
        onCreateAfter(block.id);
      }
    } else if (e.key === 'Backspace' && content === '' && !isEditing) {
      e.preventDefault();
      onDelete(block.id);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Save cursor position before indent/outdent
      const selection = window.getSelection();
      const cursorPos = selection?.getRangeAt(0).startOffset || 0;
      
      if (e.shiftKey) {
        onOutdent(block.id);
      } else {
        onIndent(block.id);
      }
      
      // Restore cursor position after indent/outdent
      setTimeout(() => {
        if (contentRef.current && window.getSelection) {
          const range = document.createRange();
          const sel = window.getSelection();
          const textNode = contentRef.current.firstChild || contentRef.current;
          const maxOffset = textNode.textContent?.length || 0;
          range.setStart(textNode, Math.min(cursorPos, maxOffset));
          range.collapse(true);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
      }, 10);
    } else if (e.key === 'ArrowUp' && !isEditing) {
      e.preventDefault();
      onMoveFocusUp();
    } else if (e.key === 'ArrowDown' && !isEditing) {
      e.preventDefault();
      onMoveFocusDown();
    } else if (e.key === 'ArrowUp' && isEditing) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        const editorRect = contentRef.current?.getBoundingClientRect();
        if (editorRect && rect.top <= editorRect.top + 5) {
          e.preventDefault();
          onMoveFocusUp();
        }
      }
    } else if (e.key === 'ArrowDown' && isEditing) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        const editorRect = contentRef.current?.getBoundingClientRect();
        if (editorRect && rect.bottom >= editorRect.bottom - 5) {
          e.preventDefault();
          onMoveFocusDown();
        }
      }
    }
  };

  const handleInput = () => {
    const content = contentRef.current?.textContent || '';
    if (content !== lastValueRef.current) {
      lastValueRef.current = content;
      onUpdate(block.id, content);
    }
  };

  const handleFocus = () => {
    onFocus(block.id);
    setIsEditing(true);
  };

  const handleBlur = () => {
    setIsEditing(false);
  };

  const handleBulletClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasChildren) {
      onToggleCollapse(block.id);
    }
  };

  return (
    <div className="block-container" style={{ paddingLeft: `${depth * 28}px` }}>
      <div className="block-wrapper">
        <div
          className={`block-bullet ${hasChildren ? 'has-children' : ''} ${block.isCollapsed ? 'collapsed' : ''}`}
          onClick={handleBulletClick}
        >
          <span className="bullet-icon">•</span>
        </div>
        <div
          ref={(el) => {
            contentRef.current = el;
            blockRef(el);
          }}
          className={`block-editor ${isEditing ? 'editing' : ''}`}
          contentEditable
          suppressContentEditableWarning
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          onFocus={handleFocus}
          onBlur={handleBlur}
          data-placeholder="Click to edit or type '/' for commands"
          spellCheck={false}
        />
      </div>
    </div>
  );
};