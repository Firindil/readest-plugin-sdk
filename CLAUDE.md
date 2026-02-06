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

## Critical Rules

1. No runtime dependency on Readest — the SDK compiles standalone
2. React is a peer dependency
3. TypeScript strict mode, no `any` in public APIs
4. Every public function and interface has JSDoc comments
5. The Booksmith sidecar server wraps existing code from `../epub-llm-cleaner/`, does NOT duplicate it

## Execution Strategy: Orchestrator + Phase Agents

**IMPORTANT**: This is a large project. Do NOT implement it in a single long context. Use the Task tool to delegate each phase to a subagent. This keeps each phase in a fresh context window and prevents stale context from degrading code quality.

### How to Execute

Act as a **thin orchestrator**. For each phase:

1. **Delegate** the phase to a Task subagent with a clear prompt that tells it to read SPEC.md
2. **Verify** the build passes after the agent returns (`pnpm build` in packages/sdk)
3. **Run tests** if tests were written (`pnpm test` in packages/sdk)
4. **Commit** the phase
5. **Move on** to the next phase

Your orchestrator context should stay small — only track phase completion status and build/test results, not the file contents themselves.

### Phase Dependency Graph

```
Phase 1 (types & base class)
  └→ Phase 2 (utilities)
      └→ Phase 3 (core runtime)
          └→ Phase 4 (API implementations)
              ├→ Phase 5 (React components)  ─── can run in parallel
              ├→ Phase 6 (React hooks)       ─── can run in parallel
              ├→ Phase 7 (example plugins)   ─── can run in parallel
              └→ Phase 8 (Booksmith plugin)  ─── can run in parallel
                  └→ Phase 9 (README & final wiring)
```

- Phases 1-4: **sequential** — each depends on the previous
- Phases 5, 6, 7, 8: **parallel** — all depend on Phase 4 but not on each other. Launch these as concurrent Task agents.
- Phase 9: **sequential** — depends on everything above

### Agent Prompt Template

When delegating a phase, give each agent a prompt like:

```
You are implementing Phase N of the Readest Plugin SDK.

Working directory: D:\Documents\Projects\ChatGPT Ebook Editor\readest-plugin-sdk

First, read SPEC.md — it contains the complete technical specification including
all TypeScript interfaces, data types, and implementation details for this phase.

Your task: implement [specific files for this phase, listed from SPEC.md].

The previous phases are already complete on disk. Read any files you need from
packages/sdk/src/ to understand what's already built.

Rules:
- TypeScript strict mode, no `any` in public APIs
- JSDoc comments on every public function and interface
- Write unit tests in packages/sdk/src/__tests__/
- Must compile: run `pnpm build` in packages/sdk to verify
- Must pass tests: run `pnpm test` in packages/sdk to verify
```

### Parallel Phase Notes

When launching Phases 5-8 in parallel:
- Each agent works on different directories so there are no file conflicts
- Phase 5: `packages/sdk/src/components/`
- Phase 6: `packages/sdk/src/hooks/`
- Phase 7: `examples/hello-world/` and `examples/word-count/`
- Phase 8: `plugins/booksmith/`
- Each parallel agent should only run `tsc --noEmit` for its own package (not `pnpm build` which builds everything)
- After all 4 complete, the orchestrator runs `pnpm build` and `pnpm test` to verify the full project

## Related Projects

- **Booksmith (epub-llm-cleaner)**: `../epub-llm-cleaner/` — the LLM-powered EPUB editing toolkit that the reference plugin wraps
- **Readest**: https://github.com/readest/readest — the target host application
