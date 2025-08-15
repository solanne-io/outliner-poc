import { useState, useCallback, useRef } from 'react';
import type { BlockState } from '../types/block';
import { createBlock, getSiblings, getBlockIndex, flattenBlocks } from '../utils/blockUtils';

export const useOutliner = () => {
  const [state, setState] = useState<BlockState>(() => {
    const initialBlock = createBlock('Welcome to your outliner! Start typing here...');
    return {
      blocks: { [initialBlock.id]: initialBlock },
      rootIds: [initialBlock.id],
    };
  });

  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const blockRefs = useRef<Record<string, HTMLDivElement>>({});

  const updateBlock = useCallback((id: string, content: string) => {
    setState(prev => ({
      ...prev,
      blocks: {
        ...prev.blocks,
        [id]: {
          ...prev.blocks[id],
          content,
        },
      },
    }));
  }, []);

  const createBlockAfter = useCallback((afterId: string) => {
    setState(prev => {
      const afterBlock = prev.blocks[afterId];
      if (!afterBlock) return prev;

      const newBlock = createBlock('', afterBlock.parent);
      const newBlocks = { ...prev.blocks, [newBlock.id]: newBlock };

      if (afterBlock.parent) {
        const parent = newBlocks[afterBlock.parent];
        const afterIndex = parent.children.indexOf(afterId);
        const newChildren = [...parent.children];
        newChildren.splice(afterIndex + 1, 0, newBlock.id);
        
        newBlocks[afterBlock.parent] = {
          ...parent,
          children: newChildren,
        };
      } else {
        const afterIndex = prev.rootIds.indexOf(afterId);
        const newRootIds = [...prev.rootIds];
        newRootIds.splice(afterIndex + 1, 0, newBlock.id);
        
        setTimeout(() => {
          setFocusedBlockId(newBlock.id);
          blockRefs.current[newBlock.id]?.focus();
        }, 0);
        
        return {
          blocks: newBlocks,
          rootIds: newRootIds,
        };
      }

      setTimeout(() => {
        setFocusedBlockId(newBlock.id);
        blockRefs.current[newBlock.id]?.focus();
      }, 0);

      return {
        blocks: newBlocks,
        rootIds: prev.rootIds,
      };
    });
  }, []);

  const createChildBlock = useCallback((parentId: string) => {
    setState(prev => {
      const parent = prev.blocks[parentId];
      if (!parent) return prev;

      const newBlock = createBlock('', parentId);
      const newBlocks = {
        ...prev.blocks,
        [newBlock.id]: newBlock,
        [parentId]: {
          ...parent,
          children: [...parent.children, newBlock.id],
          isCollapsed: false,
        },
      };

      setTimeout(() => {
        setFocusedBlockId(newBlock.id);
        blockRefs.current[newBlock.id]?.focus();
      }, 0);

      return {
        blocks: newBlocks,
        rootIds: prev.rootIds,
      };
    });
  }, []);

  const deleteBlock = useCallback((id: string) => {
    setState(prev => {
      const block = prev.blocks[id];
      if (!block) return prev;

      const newBlocks = { ...prev.blocks };
      
      const deleteRecursive = (blockId: string) => {
        const b = newBlocks[blockId];
        if (b?.children) {
          b.children.forEach(childId => deleteRecursive(childId));
        }
        delete newBlocks[blockId];
      };

      if (block.parent) {
        const parent = newBlocks[block.parent];
        newBlocks[block.parent] = {
          ...parent,
          children: parent.children.filter(childId => childId !== id),
        };
      }

      deleteRecursive(id);

      return {
        blocks: newBlocks,
        rootIds: block.parent ? prev.rootIds : prev.rootIds.filter(rootId => rootId !== id),
      };
    });
  }, []);

  const indentBlock = useCallback((id: string) => {
    setState(prev => {
      const block = prev.blocks[id];
      if (!block) return prev;

      const siblings = getSiblings(prev.blocks, id, prev.rootIds);
      const index = getBlockIndex(prev.blocks, id, prev.rootIds);
      
      if (index <= 0) return prev;

      const newParentId = siblings[index - 1];
      const newParent = prev.blocks[newParentId];
      if (!newParent) return prev;

      const newBlocks = { ...prev.blocks };

      if (block.parent) {
        const oldParent = newBlocks[block.parent];
        newBlocks[block.parent] = {
          ...oldParent,
          children: oldParent.children.filter(childId => childId !== id),
        };
      }

      newBlocks[id] = {
        ...block,
        parent: newParentId,
      };

      newBlocks[newParentId] = {
        ...newParent,
        children: [...newParent.children, id],
        isCollapsed: false,
      };

      // Maintain focus after indenting
      setTimeout(() => {
        setFocusedBlockId(id);
        blockRefs.current[id]?.focus();
      }, 0);

      return {
        blocks: newBlocks,
        rootIds: block.parent ? prev.rootIds : prev.rootIds.filter(rootId => rootId !== id),
      };
    });
  }, []);

  const outdentBlock = useCallback((id: string) => {
    setState(prev => {
      const block = prev.blocks[id];
      if (!block || !block.parent) return prev;

      const parent = prev.blocks[block.parent];
      if (!parent) return prev;

      const newBlocks = { ...prev.blocks };

      newBlocks[block.parent] = {
        ...parent,
        children: parent.children.filter(childId => childId !== id),
      };

      if (parent.parent) {
        const grandParent = newBlocks[parent.parent];
        const parentIndex = grandParent.children.indexOf(parent.id);
        const newChildren = [...grandParent.children];
        newChildren.splice(parentIndex + 1, 0, id);

        newBlocks[parent.parent] = {
          ...grandParent,
          children: newChildren,
        };

        newBlocks[id] = {
          ...block,
          parent: parent.parent,
        };
      } else {
        const parentIndex = prev.rootIds.indexOf(parent.id);
        const newRootIds = [...prev.rootIds];
        newRootIds.splice(parentIndex + 1, 0, id);

        newBlocks[id] = {
          ...block,
          parent: undefined,
        };

        // Maintain focus after outdenting
        setTimeout(() => {
          setFocusedBlockId(id);
          blockRefs.current[id]?.focus();
        }, 0);

        return {
          blocks: newBlocks,
          rootIds: newRootIds,
        };
      }

      // Maintain focus after outdenting
      setTimeout(() => {
        setFocusedBlockId(id);
        blockRefs.current[id]?.focus();
      }, 0);

      return {
        blocks: newBlocks,
        rootIds: prev.rootIds,
      };
    });
  }, []);

  const toggleCollapse = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      blocks: {
        ...prev.blocks,
        [id]: {
          ...prev.blocks[id],
          isCollapsed: !prev.blocks[id].isCollapsed,
        },
      },
    }));
  }, []);

  const moveFocusUp = useCallback(() => {
    if (!focusedBlockId) return;

    const flattened = flattenBlocks(state.blocks, state.rootIds);
    const currentIndex = flattened.indexOf(focusedBlockId);
    
    if (currentIndex > 0) {
      const prevId = flattened[currentIndex - 1];
      setFocusedBlockId(prevId);
      blockRefs.current[prevId]?.focus();
    }
  }, [focusedBlockId, state.blocks, state.rootIds]);

  const moveFocusDown = useCallback(() => {
    if (!focusedBlockId) return;

    const flattened = flattenBlocks(state.blocks, state.rootIds);
    const currentIndex = flattened.indexOf(focusedBlockId);
    
    if (currentIndex < flattened.length - 1) {
      const nextId = flattened[currentIndex + 1];
      setFocusedBlockId(nextId);
      blockRefs.current[nextId]?.focus();
    }
  }, [focusedBlockId, state.blocks, state.rootIds]);

  return {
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
  };
};