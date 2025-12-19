import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock database functions
vi.mock("./db", () => ({
  getPendingTaskCandidates: vi.fn().mockResolvedValue([
    {
      id: 1,
      userId: 1,
      recordingId: 1,
      title: "Test Task 1",
      description: "Test description",
      suggestedProjectId: 1,
      suggestedPriority: "medium",
      suggestedDueDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
      aiConfidence: 85,
      isApproved: null,
      createdAt: new Date(),
    },
    {
      id: 2,
      userId: 1,
      recordingId: 1,
      title: "Test Task 2",
      description: "Another task",
      suggestedProjectId: null,
      suggestedPriority: "high",
      suggestedDueDate: Date.now() + 3 * 24 * 60 * 60 * 1000,
      aiConfidence: 92,
      isApproved: null,
      createdAt: new Date(),
    },
  ]),
  getTaskCandidateById: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    recordingId: 1,
    title: "Test Task 1",
    description: "Test description",
    suggestedProjectId: 1,
    suggestedPriority: "medium",
    suggestedDueDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
    aiConfidence: 85,
    isApproved: null,
    createdAt: new Date(),
  }),
  updateTaskCandidate: vi.fn().mockResolvedValue(undefined),
  createTask: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    projectId: 1,
    title: "Test Task 1",
    description: "Test description",
    status: "approved",
    priority: "medium",
    dueDate: Date.now() + 7 * 24 * 60 * 60 * 1000,
    aiGenerated: true,
    aiConfidence: 85,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  createReminders: vi.fn().mockResolvedValue(undefined),
  updateProjectContext: vi.fn().mockResolvedValue(undefined),
}));

// Mock notification
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("taskCandidate router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should list pending task candidates", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.taskCandidate.pending();

    expect(result).toHaveLength(2);
    expect(result[0].title).toBe("Test Task 1");
    expect(result[1].title).toBe("Test Task 2");
  });

  it("should reject a task candidate", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.taskCandidate.reject({ id: 1 });

    expect(result).toEqual({ success: true });
  });
});
