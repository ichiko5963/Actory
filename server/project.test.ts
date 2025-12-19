import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock database functions
vi.mock("./db", () => ({
  createProject: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    name: "Test Project",
    description: "Test Description",
    color: "#007AFF",
    isArchived: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  getProjectsByUser: vi.fn().mockResolvedValue([
    {
      id: 1,
      userId: 1,
      name: "Test Project",
      description: "Test Description",
      color: "#007AFF",
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]),
  getProjectById: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    name: "Test Project",
    description: "Test Description",
    color: "#007AFF",
    isArchived: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  updateProject: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    name: "Updated Project",
    description: "Updated Description",
    color: "#FF0000",
    isArchived: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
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

describe("project router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should list projects for authenticated user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.project.list();

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Test Project");
  });

  it("should create a new project", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.project.create({
      name: "Test Project",
      description: "Test Description",
      color: "#007AFF",
    });

    expect(result.name).toBe("Test Project");
    expect(result.userId).toBe(1);
  });

  it("should get a project by id", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.project.get({ id: 1 });

    expect(result?.name).toBe("Test Project");
  });

  it("should update a project", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.project.update({
      id: 1,
      name: "Updated Project",
      color: "#FF0000",
    });

    expect(result?.name).toBe("Updated Project");
  });
});
