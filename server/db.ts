import { eq, and, desc, isNull, gte, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  projects, InsertProject, Project,
  recordings, InsertRecording, Recording,
  tasks, InsertTask, Task,
  reminders, InsertReminder, Reminder,
  taskCandidates, InsertTaskCandidate, TaskCandidate,
  files, InsertFile, File,
  meetingNotes, InsertMeetingNote, MeetingNote
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============ User Functions ============
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ============ Project Functions ============
export async function createProject(project: InsertProject): Promise<Project> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(projects).values(project);
  const insertId = result[0].insertId;
  const created = await db.select().from(projects).where(eq(projects.id, insertId)).limit(1);
  return created[0];
}

export async function getProjectsByUser(userId: number): Promise<Project[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(projects)
    .where(and(eq(projects.userId, userId), eq(projects.isArchived, false)))
    .orderBy(desc(projects.updatedAt));
}

export async function getProjectById(id: number, userId: number): Promise<Project | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
    .limit(1);
  return result[0];
}

export async function updateProject(id: number, userId: number, data: Partial<InsertProject>): Promise<Project | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(projects).set(data).where(and(eq(projects.id, id), eq(projects.userId, userId)));
  return getProjectById(id, userId);
}

export async function updateProjectContext(id: number, userId: number, newContext: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const project = await getProjectById(id, userId);
  if (!project) return;
  
  const existingContext = project.context || "";
  const updatedContext = existingContext + "\n\n---\n\n" + newContext;
  
  await db.update(projects).set({ context: updatedContext }).where(eq(projects.id, id));
}

// ============ Recording Functions ============
export async function createRecording(recording: InsertRecording): Promise<Recording> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(recordings).values(recording);
  const insertId = result[0].insertId;
  const created = await db.select().from(recordings).where(eq(recordings.id, insertId)).limit(1);
  return created[0];
}

export async function getRecordingById(id: number, userId: number): Promise<Recording | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(recordings)
    .where(and(eq(recordings.id, id), eq(recordings.userId, userId)))
    .limit(1);
  return result[0];
}

export async function getRecordingsByUser(userId: number): Promise<Recording[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(recordings)
    .where(eq(recordings.userId, userId))
    .orderBy(desc(recordings.createdAt));
}

export async function updateRecording(id: number, data: Partial<InsertRecording>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(recordings).set(data).where(eq(recordings.id, id));
}

// ============ Task Functions ============
export async function createTask(task: InsertTask): Promise<Task> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(tasks).values(task);
  const insertId = result[0].insertId;
  const created = await db.select().from(tasks).where(eq(tasks.id, insertId)).limit(1);
  return created[0];
}

export async function getTasksByUser(userId: number): Promise<Task[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(tasks)
    .where(eq(tasks.userId, userId))
    .orderBy(desc(tasks.createdAt));
}

export async function getTasksByProject(projectId: number, userId: number): Promise<Task[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.userId, userId)))
    .orderBy(desc(tasks.createdAt));
}

export async function getTaskById(id: number, userId: number): Promise<Task | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
    .limit(1);
  return result[0];
}

export async function updateTask(id: number, userId: number, data: Partial<InsertTask>): Promise<Task | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(tasks).set(data).where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
  return getTaskById(id, userId);
}

export async function getApprovedTasksInRange(userId: number, startDate: number, endDate: number): Promise<Task[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(tasks)
    .where(and(
      eq(tasks.userId, userId),
      eq(tasks.status, "approved"),
      gte(tasks.dueDate, startDate),
      lte(tasks.dueDate, endDate)
    ))
    .orderBy(tasks.dueDate);
}

// ============ Task Candidate Functions ============
export async function createTaskCandidates(candidates: InsertTaskCandidate[]): Promise<TaskCandidate[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  if (candidates.length === 0) return [];
  
  await db.insert(taskCandidates).values(candidates);
  
  // Get the created candidates
  const recordingId = candidates[0].recordingId;
  return db.select().from(taskCandidates)
    .where(eq(taskCandidates.recordingId, recordingId))
    .orderBy(desc(taskCandidates.createdAt));
}

export async function getTaskCandidatesByRecording(recordingId: number, userId: number): Promise<TaskCandidate[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(taskCandidates)
    .where(and(
      eq(taskCandidates.recordingId, recordingId),
      eq(taskCandidates.userId, userId),
      isNull(taskCandidates.isApproved)
    ))
    .orderBy(desc(taskCandidates.aiConfidence));
}

export async function getPendingTaskCandidates(userId: number): Promise<TaskCandidate[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(taskCandidates)
    .where(and(
      eq(taskCandidates.userId, userId),
      isNull(taskCandidates.isApproved)
    ))
    .orderBy(desc(taskCandidates.createdAt));
}

export async function updateTaskCandidate(id: number, userId: number, isApproved: boolean): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(taskCandidates)
    .set({ isApproved })
    .where(and(eq(taskCandidates.id, id), eq(taskCandidates.userId, userId)));
}

export async function getTaskCandidateById(id: number, userId: number): Promise<TaskCandidate | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(taskCandidates)
    .where(and(eq(taskCandidates.id, id), eq(taskCandidates.userId, userId)))
    .limit(1);
  return result[0];
}

// ============ Reminder Functions ============
export async function createReminders(taskId: number, userId: number, dueDate: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const reminderTypes = [
    { type: "3_days" as const, offset: 3 * 24 * 60 * 60 * 1000 },
    { type: "1_day" as const, offset: 1 * 24 * 60 * 60 * 1000 },
    { type: "12_hours" as const, offset: 12 * 60 * 60 * 1000 },
  ];
  
  const now = Date.now();
  const remindersToCreate: InsertReminder[] = [];
  
  for (const { type, offset } of reminderTypes) {
    const scheduledAt = dueDate - offset;
    if (scheduledAt > now) {
      remindersToCreate.push({
        taskId,
        userId,
        reminderType: type,
        scheduledAt,
      });
    }
  }
  
  if (remindersToCreate.length > 0) {
    await db.insert(reminders).values(remindersToCreate);
  }
}

export async function getPendingReminders(): Promise<(Reminder & { task: Task })[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const now = Date.now();
  
  const pendingReminders = await db.select().from(reminders)
    .where(and(
      eq(reminders.isSent, false),
      lte(reminders.scheduledAt, now)
    ));
  
  const result: (Reminder & { task: Task })[] = [];
  
  for (const reminder of pendingReminders) {
    const taskResult = await db.select().from(tasks).where(eq(tasks.id, reminder.taskId)).limit(1);
    if (taskResult[0]) {
      result.push({ ...reminder, task: taskResult[0] });
    }
  }
  
  return result;
}

export async function markReminderSent(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(reminders).set({ isSent: true, sentAt: Date.now() }).where(eq(reminders.id, id));
}


// ============ File Functions ============
export async function createFile(file: InsertFile): Promise<File> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(files).values(file);
  const insertId = result[0].insertId;
  const created = await db.select().from(files).where(eq(files.id, insertId)).limit(1);
  return created[0];
}

export async function getFilesByProject(projectId: number, userId: number): Promise<File[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(files)
    .where(and(eq(files.projectId, projectId), eq(files.userId, userId)))
    .orderBy(desc(files.createdAt));
}

export async function getFileById(id: number, userId: number): Promise<File | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(files)
    .where(and(eq(files.id, id), eq(files.userId, userId)))
    .limit(1);
  return result[0];
}

export async function updateFile(id: number, userId: number, data: Partial<InsertFile>): Promise<File | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(files).set(data).where(and(eq(files.id, id), eq(files.userId, userId)));
  return getFileById(id, userId);
}

// ============ Meeting Note Functions ============
export async function createMeetingNote(note: InsertMeetingNote): Promise<MeetingNote> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(meetingNotes).values(note);
  const insertId = result[0].insertId;
  const created = await db.select().from(meetingNotes).where(eq(meetingNotes.id, insertId)).limit(1);
  return created[0];
}

export async function getMeetingNotesByFile(fileId: number, userId: number): Promise<MeetingNote[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(meetingNotes)
    .where(and(eq(meetingNotes.fileId, fileId), eq(meetingNotes.userId, userId)))
    .orderBy(desc(meetingNotes.meetingDate));
}

export async function getMeetingNotesByProject(projectId: number, userId: number): Promise<MeetingNote[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(meetingNotes)
    .where(and(eq(meetingNotes.projectId, projectId), eq(meetingNotes.userId, userId)))
    .orderBy(desc(meetingNotes.meetingDate));
}

export async function getMeetingNoteById(id: number, userId: number): Promise<MeetingNote | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(meetingNotes)
    .where(and(eq(meetingNotes.id, id), eq(meetingNotes.userId, userId)))
    .limit(1);
  return result[0];
}

export async function updateMeetingNote(id: number, userId: number, data: Partial<InsertMeetingNote>): Promise<MeetingNote | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(meetingNotes).set(data).where(and(eq(meetingNotes.id, id), eq(meetingNotes.userId, userId)));
  return getMeetingNoteById(id, userId);
}

export async function getRecentMeetingNotes(userId: number, limit: number = 10): Promise<MeetingNote[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(meetingNotes)
    .where(eq(meetingNotes.userId, userId))
    .orderBy(desc(meetingNotes.createdAt))
    .limit(limit);
}
