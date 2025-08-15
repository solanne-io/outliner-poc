# Outliner POC

A Logseq-inspired outliner editor prototype built with React and TypeScript. This project demonstrates a fully functional block-based editor with hierarchical organization, keyboard navigation, and a clean, minimal interface.

## 🚀 Demo

Try it locally by running:
```bash
npm install
npm run dev
```

## ✨ Features

### Core Editing
- **Block-based editing**: Each thought or idea is a separate block
- **Hierarchical structure**: Infinite nesting of blocks with parent-child relationships
- **Real-time updates**: Smooth, responsive editing experience
- **Natural text input**: ContentEditable implementation that feels native

### Keyboard Navigation
- **Enter**: Create a new sibling block below
- **Cmd/Ctrl + Enter**: Create a child block (nested)
- **Tab**: Indent block (make it a child of the block above)
- **Shift + Tab**: Outdent block (move up one level)
- **Backspace** (on empty block): Delete the current block
- **Arrow Up/Down**: Navigate between blocks
- **Click bullet point**: Collapse/expand blocks with children

### User Experience
- **Focus management**: Maintains focus when creating, indenting, or navigating blocks
- **Cursor preservation**: Keeps cursor position when performing operations
- **Visual feedback**: Hover and focus states for better interaction clarity
- **Collapsible sections**: Hide/show child blocks to focus on specific areas
- **Clean aesthetics**: Minimalist design inspired by Logseq

## 🛠️ Tech Stack

- **React 18** - UI library
- **TypeScript** - Type safety and better DX
- **Vite** - Fast build tool and dev server
- **CSS** - Custom styling (no UI framework dependencies)

## 📁 Project Structure

```
src/
├── components/
│   ├── BlockEditor.tsx      # Individual block editor component
│   ├── BlockTree.tsx        # Recursive block tree renderer
│   └── Outliner.tsx         # Main outliner container
├── hooks/
│   └── useOutliner.ts       # Core outliner logic and state management
├── types/
│   └── block.ts             # TypeScript interfaces
└── utils/
    └── blockUtils.ts        # Block manipulation utilities
```

## 🏗️ Architecture Decisions

### State Management
- Uses React hooks for local state management
- Block data stored in a normalized structure (Record<id, Block>)
- Separate tracking of root block IDs for efficient rendering

### Component Design
- **BlockEditor**: Handles individual block editing and keyboard interactions
- **BlockTree**: Manages recursive rendering of nested blocks
- **Outliner**: Container component that orchestrates the entire editor

### Key Implementation Details
- Uses `contentEditable` for natural text editing
- Implements custom focus management system with refs
- Maintains cursor position during structural changes
- Efficient re-rendering with normalized state structure

## 🚦 Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/solanne-io/outliner-poc.git
cd outliner-poc
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

## 🔄 Potential Enhancements

### Features
- [ ] Markdown support in blocks
- [ ] Drag and drop to reorder blocks
- [ ] Multi-block selection
- [ ] Copy/paste block trees
- [ ] Undo/redo functionality
- [ ] Search and filter blocks
- [ ] Block references and bi-directional linking
- [ ] Tags and metadata
- [ ] Export to various formats (Markdown, JSON, etc.)

### Technical Improvements
- [ ] Persistent storage (localStorage/IndexedDB)
- [ ] Backend integration for multi-device sync
- [ ] Performance optimization for large documents
- [ ] Virtualization for handling thousands of blocks
- [ ] Collaborative editing (CRDT/OT)
- [ ] Plugin system for extensibility

## 🤝 Contributing

This is a proof of concept project. Feel free to fork and experiment!

## 📝 License

MIT

## 🙏 Acknowledgments

- Inspired by [Logseq](https://logseq.com/) - A privacy-first, open-source knowledge base
- Built as a learning exercise to understand outliner mechanics

---

Created with 🤖 [Claude Code](https://claude.ai/code)