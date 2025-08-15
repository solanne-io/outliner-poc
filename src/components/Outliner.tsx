import React from 'react';
import { BlockTree } from './BlockTree';
import { useOutliner } from '../hooks/useOutliner';
import './Outliner.css';

export const Outliner: React.FC = () => {
  const {
    state,
    focusedBlockId,
    setFocusedBlockId,
    blockRefs,
    updateBlock,
    createBlockAfter,
    createChildBlock,
    deleteBlock,
    indentBlock,
    outdentBlock,
    toggleCollapse,
    moveFocusUp,
    moveFocusDown,
  } = useOutliner();

  const setBlockRef = (blockId: string, el: HTMLDivElement | null) => {
    if (el) {
      blockRefs.current[blockId] = el;
    } else {
      delete blockRefs.current[blockId];
    }
  };

  return (
    <div className="outliner">
      <div className="outliner-header">
        <h1>Outliner Editor</h1>
        <div className="outliner-subtitle">A Logseq-inspired block editor</div>
      </div>
      
      <div className="outliner-content">
        <div className="page-title">Today's Notes</div>
        <div className="blocks-container">
          {state.rootIds.map(rootId => {
            const block = state.blocks[rootId];
            if (!block) return null;
            
            return (
              <BlockTree
                key={block.id}
                block={block}
                blocks={state.blocks}
                depth={0}
                focusedBlockId={focusedBlockId}
                onUpdate={updateBlock}
                onCreateAfter={createBlockAfter}
                onCreateChild={createChildBlock}
                onDelete={deleteBlock}
                onIndent={indentBlock}
                onOutdent={outdentBlock}
                onToggleCollapse={toggleCollapse}
                onFocus={setFocusedBlockId}
                onMoveFocusUp={moveFocusUp}
                onMoveFocusDown={moveFocusDown}
                setBlockRef={setBlockRef}
              />
            );
          })}
        </div>
      </div>

      <div className="outliner-shortcuts">
        <h3>Keyboard Shortcuts</h3>
        <div className="shortcut-list">
          <div className="shortcut">
            <span className="key">Enter</span>
            <span className="description">Create new block</span>
          </div>
          <div className="shortcut">
            <span className="key">Cmd/Ctrl + Enter</span>
            <span className="description">Create child block</span>
          </div>
          <div className="shortcut">
            <span className="key">Tab</span>
            <span className="description">Indent block</span>
          </div>
          <div className="shortcut">
            <span className="key">Shift + Tab</span>
            <span className="description">Outdent block</span>
          </div>
          <div className="shortcut">
            <span className="key">Backspace</span>
            <span className="description">(empty block) Delete block</span>
          </div>
          <div className="shortcut">
            <span className="key">↑ ↓</span>
            <span className="description">Navigate between blocks</span>
          </div>
          <div className="shortcut">
            <span className="key">Click bullet</span>
            <span className="description">Collapse/expand</span>
          </div>
        </div>
      </div>
    </div>
  );
};