import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, bigint } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Projects table - stores project information with accumulated context
 */
export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  context: text("context"), // Accumulated context from past tasks and notes
  color: varchar("color", { length: 7 }).default("#007AFF"), // Apple blue default
  isArchived: boolean("isArchived").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

/**
 * Files table - stores files within projects (folders for organizing meeting notes)
 * Structure: Project > File > Meeting Notes
 */
export const files = mysqlTable("files", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  projectId: int("projectId").notNull(), // Parent project
  name: varchar("name", { length: 255 }).notNull(), // e.g., "2024-12-19_プロジェクト進捗会議"
  description: text("description"),
  fileType: mysqlEnum("fileType", ["folder", "meeting_notes", "document"]).default("meeting_notes").notNull(),
  parentFileId: int("parentFileId"), // For nested folder structure (optional)
  aiGenerated: boolean("aiGenerated").default(false).notNull(), // Was this file auto-created by AI?
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type File = typeof files.$inferSelect;
export type InsertFile = typeof files.$inferInsert;

/**
 * Meeting notes table - stores structured meeting notes within files
 */
export const meetingNotes = mysqlTable("meetingNotes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  fileId: int("fileId").notNull(), // Parent file
  projectId: int("projectId").notNull(), // Denormalized for easier queries
  recordingId: int("recordingId"), // Source recording if from voice
  title: varchar("title", { length: 500 }).notNull(), // Meeting title
  summary: text("summary"), // AI-generated summary
  keyPoints: text("keyPoints"), // JSON array of key points
  decisions: text("decisions"), // JSON array of decisions made
  actionItems: text("actionItems"), // JSON array of action items (linked to tasks)
  participants: text("participants"), // JSON array of participants mentioned
  rawTranscription: text("rawTranscription"), // Original transcription
  meetingDate: bigint("meetingDate", { mode: "number" }), // When the meeting occurred
  duration: int("duration"), // Duration in seconds
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MeetingNote = typeof meetingNotes.$inferSelect;
export type InsertMeetingNote = typeof meetingNotes.$inferInsert;

/**
 * Recordings table - stores voice recordings and their transcriptions
 */
export const recordings = mysqlTable("recordings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  projectId: int("projectId"), // Can be null initially, assigned after processing
  fileId: int("fileId"), // Associated file (meeting notes container)
  audioUrl: varchar("audioUrl", { length: 512 }).notNull(),
  audioKey: varchar("audioKey", { length: 255 }).notNull(),
  duration: int("duration"), // Duration in seconds
  transcription: text("transcription"), // Raw transcription from Whisper
  structuredNotes: text("structuredNotes"), // AI-structured meeting notes (JSON)
  status: mysqlEnum("status", ["uploading", "transcribing", "processing", "completed", "failed"]).default("uploading").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Recording = typeof recordings.$inferSelect;
export type InsertRecording = typeof recordings.$inferInsert;

/**
 * Tasks table - stores tasks with their status and scheduling
 */
export const tasks = mysqlTable("tasks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  projectId: int("projectId"),
  fileId: int("fileId"), // Associated file (for context)
  meetingNoteId: int("meetingNoteId"), // Source meeting note if from meeting
  recordingId: int("recordingId"), // Source recording if generated from voice
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "completed"]).default("pending").notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high"]).default("medium").notNull(),
  dueDate: bigint("dueDate", { mode: "number" }), // UTC timestamp in milliseconds
  completedAt: bigint("completedAt", { mode: "number" }), // UTC timestamp when completed
  aiGenerated: boolean("aiGenerated").default(false).notNull(),
  aiConfidence: int("aiConfidence"), // AI confidence score 0-100
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;

/**
 * Reminders table - stores automatic reminders for tasks
 */
export const reminders = mysqlTable("reminders", {
  id: int("id").autoincrement().primaryKey(),
  taskId: int("taskId").notNull(),
  userId: int("userId").notNull(),
  reminderType: mysqlEnum("reminderType", ["3_days", "1_day", "12_hours"]).notNull(),
  scheduledAt: bigint("scheduledAt", { mode: "number" }).notNull(), // UTC timestamp
  isSent: boolean("isSent").default(false).notNull(),
  sentAt: bigint("sentAt", { mode: "number" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Reminder = typeof reminders.$inferSelect;
export type InsertReminder = typeof reminders.$inferInsert;

/**
 * Task candidates table - stores AI-generated task suggestions before approval
 */
export const taskCandidates = mysqlTable("taskCandidates", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  recordingId: int("recordingId").notNull(),
  suggestedProjectId: int("suggestedProjectId"),
  suggestedFileId: int("suggestedFileId"), // AI-suggested file to place this task
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  suggestedDueDate: bigint("suggestedDueDate", { mode: "number" }),
  suggestedPriority: mysqlEnum("suggestedPriority", ["low", "medium", "high"]).default("medium"),
  aiConfidence: int("aiConfidence"), // AI confidence score 0-100
  isApproved: boolean("isApproved"), // null = pending, true = approved, false = rejected
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TaskCandidate = typeof taskCandidates.$inferSelect;
export type InsertTaskCandidate = typeof taskCandidates.$inferInsert;
