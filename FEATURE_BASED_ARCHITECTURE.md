# Feature-Based React Architecture Guide

> This document defines the architectural guidelines for organizing React code in this project. Claude and all developers should follow this structure.

## Why Feature-Based Architecture?

### Problems with Type-Based Organization

Type-based organization (grouping by `components/`, `hooks/`, `types/`, etc.) creates significant scalability issues:

1. **Low Cohesion** - A single feature requires touching multiple folders (types, hooks, API, store, components)
2. **Scattered Components** - Child elements live outside their parent directories
3. **High Coupling** - Unclear dependencies across utility folders create "junk drawer" directories
4. **Poor Discoverability** - Large search space leads to duplicate functions and missed reuse opportunities
5. **Dead Code Accumulation** - Orphaned hooks/constants remain after component deletions
6. **Testing Challenges** - Tests target helpers rather than use cases, unclear feature boundaries

---

## Core Principles

### 1. Colocation of Related Code

**Keep related code together.** Hooks, constants, types, and child components should live with their parent feature to reduce cognitive load and accelerate modifications.

```
// BAD - Type-based
src/
├── components/
│   └── UserProfile.tsx
├── hooks/
│   └── useUserData.ts
├── types/
│   └── user.ts
└── utils/
    └── formatUserName.ts

// GOOD - Feature-based
src/features/user-profile/
├── UserProfile.tsx
├── useUserData.ts
├── types.ts
└── utils.ts
```

### 2. Component Hierarchy (Blocks vs Elements)

Distinguish between:

- **Blocks**: Independent, self-contained components serving user goals (e.g., `UserProfile`, `Dashboard`)
- **Elements**: Sub-components existing only within parent contexts (e.g., `UserAvatar`, `ProfileStats`)

Elements should live within their parent feature folder, NOT in separate directories.

### 3. Reduced Cross-Module Coupling

Minimize dependencies between feature folders. Features should be independent and composable at the application level.

---

## Folder Structure

### Root Structure

```
src/
├── app/                    # Application layer (routes, providers, app entry)
├── components/             # SHARED components used across multiple features
├── config/                 # Global configurations and environment variables
├── features/               # Feature-based modules (PRIMARY organization)
├── hooks/                  # SHARED hooks used across multiple features
├── lib/                    # Preconfigured reusable libraries
├── stores/                 # Global state stores (if needed)
├── types/                  # SHARED TypeScript types
└── utils/                  # SHARED utility functions
```

### Feature Folder Structure

Each feature contains only the subdirectories it needs:

```
src/features/awesome-feature/
├── api/                    # API requests and hooks specific to feature
├── components/             # Components scoped to this feature
│   ├── FeatureMain.tsx
│   ├── FeatureHeader.tsx   # Element - only used within this feature
│   └── FeatureList.tsx     # Element - only used within this feature
├── hooks/                  # Feature-specific hooks
├── types/                  # TypeScript types used within feature
├── utils/                  # Utility functions for feature
└── index.ts                # Public API (optional barrel file)
```

**Note**: Not every feature needs all subdirectories. Only include what's necessary.

---

## Import Rules

### Unidirectional Code Flow

Code flows in ONE direction: `shared → features → app`

```
┌─────────────────────────────────────────────────┐
│                      APP                         │
│  (routes, providers, feature composition)        │
└─────────────────────────────────────────────────┘
                        ▲
                        │ imports from
┌─────────────────────────────────────────────────┐
│                   FEATURES                       │
│  (self-contained feature modules)                │
└─────────────────────────────────────────────────┘
                        ▲
                        │ imports from
┌─────────────────────────────────────────────────┐
│                    SHARED                        │
│  (components, hooks, utils, types, lib)          │
└─────────────────────────────────────────────────┘
```

### Strict Import Restrictions

| From        | Can Import From                              |
| ----------- | -------------------------------------------- |
| `app/`      | `features/`, `shared/`                       |
| `features/` | `shared/` only (NOT other features, NOT app) |
| `shared/`   | Other `shared/` modules only                 |

### Cross-Feature Communication

**Features should NEVER import from each other directly.**

```typescript
// BAD - Cross-feature import
import { UserCard } from "@/features/users/components/UserCard";
// Inside features/posts/PostAuthor.tsx

// GOOD - Compose at app level or use shared components
// Option 1: Move to shared if used by multiple features
import { UserCard } from "@/components/UserCard";

// Option 2: Compose features at app/route level
// In app/routes/post.tsx
import { PostView } from "@/features/posts";
import { UserProfile } from "@/features/users";
```

---

## Barrel Files (index.ts)

### When to Use Barrel Files

Use barrel files to define the **public API** of a feature:

```typescript
// features/user-profile/index.ts
export { UserProfile } from "./components/UserProfile";
export { useUserProfile } from "./hooks/useUserProfile";
export type { UserProfileProps } from "./types";
// Only export what external consumers need
```

### When NOT to Use Barrel Files

- Don't re-export everything blindly
- Don't use barrel files in `shared/` directories (import directly for tree-shaking)
- Don't create barrel files for internal-only modules

### Import Pattern

```typescript
// GOOD - Import from feature barrel
import { UserProfile, useUserProfile } from "@/features/user-profile";

// BAD - Import internal implementation
import { UserProfile } from "@/features/user-profile/components/UserProfile";
```

---

## When to Create a New Feature

Create a new feature folder when:

1. The functionality serves a distinct user goal
2. It has its own state, API calls, or complex logic
3. It could potentially be removed without affecting other features
4. It contains 3+ related components

**Examples of features**: `auth`, `dashboard`, `settings`, `user-profile`, `notifications`, `billing`

---

## Migration Checklist

When refactoring to feature-based architecture:

- [ ] Identify distinct user-facing features
- [ ] Move related components into feature folders
- [ ] Colocate hooks, types, and utils with their feature
- [ ] Extract truly shared code to `shared/` directories
- [ ] Update import paths
- [ ] Remove dead code from old locations
- [ ] Verify no cross-feature imports exist

---

## Summary

| Principle      | Rule                                             |
| -------------- | ------------------------------------------------ |
| Colocation     | Related code lives together                      |
| Independence   | Features don't import from each other            |
| Direction      | `shared → features → app`                        |
| Hierarchy      | Elements live inside their parent Block's folder |
| Public API     | Use barrel files for feature exports only        |
| Minimal Shared | Only truly reusable code goes in `shared/`       |

---
