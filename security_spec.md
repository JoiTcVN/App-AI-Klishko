# Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Unauthenticated users have zero read/write access to any `/users/**` document.
2. Verified Google Auth identity (`request.auth != null && request.auth.token.email_verified == true`) is mandatory for all user-scoped reads and writes.
3. Cross-user isolation: user `uidA` cannot `get`, `list`, `create`, `update`, or `delete` any document under `/users/{uidB}/**` (`uidA != uidB`).
4. Subcollection records (`notes`, `tasks`, `plans`, `visionBoards`, `conversations`, `notebooks`, `notebookSources`, `syncHistory`, `aiConversations`, and nested `aiMessages`) require existing parent `/users/{userId}` document (and parent `aiConversations/{conversationId}` for `aiMessages`) on `create` and exact `uid == userId` ownership matching.
5. All `createdAt` and `updatedAt` timestamps must match server `request.time`, and `createdAt`, `id`, and `uid` remain immutable on `update`.
6. Ghost/shadow fields are rejected via `keys().hasAll(...)`, `keys().hasOnly(...)`, and per-action `affectedKeys().hasOnly(...)`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read of `/users/{uidA}/notes/{noteId}` or `/users/{uidA}/notebooks/{notebookId}`.
2. Unverified token (`email_verified: false`) attempting write to `/users/{uidA}/notes/{noteId}` or `/users/{uidA}/notebooks/{notebookId}`.
3. Cross-tenant read (`uidB` reading `/users/{uidA}/private/profile` or `/users/{uidA}/syncHistory/{syncId}`).
4. Cross-tenant list (`uidB` listing `/users/{uidA}/notes` or `/users/{uidA}/notebookSources`).
5. Identity spoofing (`uidA` creating `/users/{uidA}/notebooks/{notebookId}` with `uid: uidB`).
6. Ghost field injection (`isAdmin: true` or `oauthToken: "leak"` added to `/users/{uidA}/notebooks/{notebookId}` or `notes`).
7. ID poisoning (`notebookId` / `noteId` exceeding 128 chars or containing `../$`).
8. Oversized note content (`content.size() > 100000`), oversized AI message (`content.size() > 40000`), or unbounded tags (`tags.size() > 20`).
9. Client-forged `createdAt` / `updatedAt` timestamp (not equal to `request.time`).
10. Modifying immutable `uid`, `id`, `notebookId`, or `createdAt` during an `update`.
11. Invalid enum value (`folder: "admin_secrets"` on Note, `state: "HACKED"` on NotebookSource, or `mode: "root"` on AiNotebookConversation).
12. Creating `aiMessages` when parent `/users/{uidA}/aiConversations/{conversationId}` does not exist.

