# Readest Plugin SDK

## What This Is

A standalone plugin SDK for the Readest ebook reader (Tauri v2 + Next.js). It enables third-party extensions to add features like LLM-powered editing, annotations, content filtering, and more. The SDK is designed to be proposed upstream to the Readest project.

## Full Specification

**Read `SPEC.md` in this directory before writing any code.** It contains:
- Complete TypeScript interfaces for all APIs
- Data types for Book, Chapter, Annotation, TextSelection, etc.
- Plugin manifest format (`plugin.json`)
- Plugin lifecycle (load → activate → running → deactivate → unload)
- Architecture diagram and design decisions
- Sidecar management for backend processes
- File-by-file project structure
- Implementation order (9 phases)
- Testing strategy

## Tech Stack

- **Language**: TypeScript (strict mode)
- **UI Framework**: React (peer dependency, not bundled)
- **Build**: pnpm monorepo
- **Testing**: vitest
- **Package Manager**: pnpm with workspace
- **Sidecar Server**: Python + FastAPI (for Booksmith plugin only)

## Build Commands

```bash
pnpm install          # Install dependencies
pnpm build            # Build all packages
pnpm test             # Run all tests
pnpm lint             # Lint all packages
```

## Implementation Order

Follow SPEC.md Phase 1-9 in order. Each phase should compile and pass tests before moving on.

**Critical rules:**
1. No runtime dependency on Readest — the SDK compiles standalone
2. React is a peer dependency
3. TypeScript strict mode, no `any` in public APIs
4. Every public function and interface has JSDoc comments
5. The Booksmith sidecar server wraps existing code from `../epub-llm-cleaner/`, does NOT duplicate it

## Related Projects

- **Booksmith (epub-llm-cleaner)**: `../epub-llm-cleaner/` — the LLM-powered EPUB editing toolkit that the reference plugin wraps
- **Readest**: https://github.com/readest/readest — the target host application
