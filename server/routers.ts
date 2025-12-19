import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { invokeLLM } from "./_core/llm";
import { transcribeAudio } from "./_core/voiceTranscription";
import { notifyOwner } from "./_core/notification";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";
import {
  createProject, getProjectsByUser, getProjectById, updateProject, updateProjectContext,
  createRecording, getRecordingById, getRecordingsByUser, updateRecording,
  createTask, getTasksByUser, getTasksByProject, getTaskById, updateTask, getApprovedTasksInRange,
  createTaskCandidates, getTaskCandidatesByRecording, getPendingTaskCandidates, updateTaskCandidate, getTaskCandidateById,
  createReminders,
  createFile, getFilesByProject, getFileById, updateFile,
  createMeetingNote, getMeetingNotesByFile, getMeetingNotesByProject, getMeetingNoteById, getRecentMeetingNotes
} from "./db";

export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ============ Project Router ============
  project: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getProjectsByUser(ctx.user.id);
    }),
    
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        return getProjectById(input.id, ctx.user.id);
      }),
    
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        return createProject({
          userId: ctx.user.id,
          name: input.name,
          description: input.description,
          color: input.color,
        });
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
        isArchived: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        return updateProject(id, ctx.user.id, data);
      }),
  }),

  // ============ Recording Router ============
  recording: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getRecordingsByUser(ctx.user.id);
    }),
    
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        return getRecordingById(input.id, ctx.user.id);
      }),
    
    upload: protectedProcedure
      .input(z.object({
        audioBase64: z.string(),
        mimeType: z.string(),
        duration: z.number().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          console.log("[Upload] Starting upload. MimeType:", input.mimeType, "Duration:", input.duration);
          
          // Convert base64 to buffer
          let audioBuffer: Buffer;
          try {
            audioBuffer = Buffer.from(input.audioBase64, "base64");
            console.log("[Upload] Base64 decoded. Size:", audioBuffer.length, "bytes");
          } catch (error) {
            console.error("[Upload] Base64 decode failed:", error);
            throw new Error("音声データのデコードに失敗しました");
          }
          
          if (audioBuffer.length === 0) {
            throw new Error("音声データが空です");
          }
          
          // Generate unique key
          const extension = input.mimeType.split("/")[1]?.split(";")[0] || "webm";
          const audioKey = `recordings/${ctx.user.id}/${nanoid()}.${extension}`;
          console.log("[Upload] Generated key:", audioKey);
          
          // Upload to S3
          let audioUrl: string;
          try {
            const result = await storagePut(audioKey, audioBuffer, input.mimeType);
            audioUrl = result.url;
            console.log("[Upload] Upload successful. URL:", audioUrl);
          } catch (error) {
            console.error("[Upload] Storage upload failed:", error);
            throw new Error(`ストレージへのアップロードに失敗しました: ${error instanceof Error ? error.message : "不明なエラー"}`);
          }
          
          // Create recording entry
          let recording;
          try {
            recording = await createRecording({
              userId: ctx.user.id,
              audioUrl,
              audioKey,
              duration: input.duration,
              status: "transcribing",
            });
            console.log("[Upload] Recording created. ID:", recording.id);
          } catch (error) {
            console.error("[Upload] Database insert failed:", error);
            throw new Error(`録音データの保存に失敗しました: ${error instanceof Error ? error.message : "不明なエラー"}`);
          }
          
          return recording;
        } catch (error) {
          console.error("[Upload] Upload failed:", error);
          throw error;
        }
      }),
    
    transcribe: protectedProcedure
      .input(z.object({ recordingId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const recording = await getRecordingById(input.recordingId, ctx.user.id);
        if (!recording) throw new Error("Recording not found");
        
        try {
          console.log("[Transcribe] Starting transcription for recording:", recording.id);
          console.log("[Transcribe] Audio URL:", recording.audioUrl);
          
          // Transcribe using Whisper
          const result = await transcribeAudio({
            audioUrl: recording.audioUrl,
            language: "ja",
          });
          
          console.log("[Transcribe] Result:", JSON.stringify(result).slice(0, 500));
          
          // Check for error
          if ('error' in result) {
            console.error("[Transcribe] Error:", result);
            throw new Error(`${result.error}: ${result.details || ''}`);
          }
          
          // Update recording with transcription
          await updateRecording(recording.id, {
            transcription: result.text,
            status: "processing",
          });
          
          return { transcription: result.text };
        } catch (error) {
          console.error("[Transcribe] Exception:", error);
          await updateRecording(recording.id, { status: "failed" });
          throw error;
        }
      }),
    
    process: protectedProcedure
      .input(z.object({ recordingId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const recording = await getRecordingById(input.recordingId, ctx.user.id);
        if (!recording || !recording.transcription) {
          throw new Error("Recording not found or not transcribed");
        }
        
        // Get user's projects and their files for context
        const userProjects = await getProjectsByUser(ctx.user.id);
        const projectsWithFiles = await Promise.all(
          userProjects.map(async (p) => {
            const projectFiles = await getFilesByProject(p.id, ctx.user.id);
            return {
              id: p.id,
              name: p.name,
              description: p.description,
              context: p.context?.slice(0, 300),
              files: projectFiles.map(f => ({ id: f.id, name: f.name, type: f.fileType })),
            };
          })
        );
        
        const today = new Date();
        const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        
        // Use LLM to structure notes, extract tasks, and determine file placement
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `あなたは音声メモから議事録とタスクを抽出するAIアシスタントです。
音声メモを分析し、以下の形式でJSONを返してください：

{
  "meetingInfo": {
    "title": "会議のタイトル（10文字以内で簡潔に）",
    "suggestedProjectId": 最も適切なプロジェクトIDまたはnull,
    "suggestedFileName": "${dateStr}_会議名" の形式でファイル名を提案,
    "shouldCreateNewProject": 既存プロジェクトに合わない場合はtrue,
    "newProjectName": 新規プロジェクトが必要な場合の名前
  },
  "structuredNotes": {
    "summary": "メモの要約（1-2文）",
    "keyPoints": ["重要なポイント1", "重要なポイント2"],
    "decisions": ["決定事項があれば"],
    "participants": ["言及された人物"]
  },
  "tasks": [
    {
      "title": "具体的で実行可能なタスク名（20文字以内）",
      "description": "タスクの詳細説明",
      "suggestedProjectId": プロジェクトIDまたはnull,
      "suggestedPriority": "low" | "medium" | "high",
      "suggestedDueDays": 期限までの日数（1-30）,
      "confidence": 確信度（0-100）
    }
  ]
}

タスクは具体的で実行可能なものだけを抽出。
プロジェクトは内容に最も関連するものを選択。`
            },
            {
              role: "user",
              content: `音声メモの文字起こし:
${recording.transcription}

利用可能なプロジェクトとファイル:
${JSON.stringify(projectsWithFiles, null, 2)}

上記の音声メモから議事録とタスクを抽出し、適切なプロジェクトに配置してください。`
            }
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "meeting_extraction",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  meetingInfo: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      suggestedProjectId: { type: ["integer", "null"] },
                      suggestedFileName: { type: "string" },
                      shouldCreateNewProject: { type: "boolean" },
                      newProjectName: { type: "string" }
                    },
                    required: ["title", "suggestedProjectId", "suggestedFileName", "shouldCreateNewProject", "newProjectName"],
                    additionalProperties: false
                  },
                  structuredNotes: {
                    type: "object",
                    properties: {
                      summary: { type: "string" },
                      keyPoints: { type: "array", items: { type: "string" } },
                      decisions: { type: "array", items: { type: "string" } },
                      participants: { type: "array", items: { type: "string" } }
                    },
                    required: ["summary", "keyPoints", "decisions", "participants"],
                    additionalProperties: false
                  },
                  tasks: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        description: { type: "string" },
                        suggestedProjectId: { type: ["integer", "null"] },
                        suggestedPriority: { type: "string", enum: ["low", "medium", "high"] },
                        suggestedDueDays: { type: "integer" },
                        confidence: { type: "integer" }
                      },
                      required: ["title", "description", "suggestedProjectId", "suggestedPriority", "suggestedDueDays", "confidence"],
                      additionalProperties: false
                    }
                  }
                },
                required: ["meetingInfo", "structuredNotes", "tasks"],
                additionalProperties: false
              }
            }
          }
        });
        
        const messageContent = response.choices[0]?.message?.content;
        if (!messageContent || typeof messageContent !== 'string') throw new Error("Failed to process recording");
        
        const parsed = JSON.parse(messageContent);
        const { meetingInfo, structuredNotes, tasks } = parsed;
        
        // Determine or create project
        let projectId = meetingInfo.suggestedProjectId;
        if (meetingInfo.shouldCreateNewProject && meetingInfo.newProjectName) {
          const newProject = await createProject({
            userId: ctx.user.id,
            name: meetingInfo.newProjectName,
            description: `自動作成: ${structuredNotes.summary}`,
          });
          projectId = newProject.id;
        }
        
        // Create file for meeting notes
        let fileId: number | undefined;
        if (projectId) {
          const file = await createFile({
            userId: ctx.user.id,
            projectId,
            name: meetingInfo.suggestedFileName || `${dateStr}_会議メモ`,
            fileType: "meeting_notes",
            aiGenerated: true,
          });
          fileId = file.id;
          
          // Create meeting note
          await createMeetingNote({
            userId: ctx.user.id,
            fileId: file.id,
            projectId,
            recordingId: recording.id,
            title: meetingInfo.title,
            summary: structuredNotes.summary,
            keyPoints: JSON.stringify(structuredNotes.keyPoints),
            decisions: JSON.stringify(structuredNotes.decisions),
            participants: JSON.stringify(structuredNotes.participants),
            rawTranscription: recording.transcription,
            meetingDate: Date.now(),
            duration: recording.duration || 0,
          });
        }
        
        // Update recording with structured notes and file reference
        await updateRecording(recording.id, {
          structuredNotes: JSON.stringify(structuredNotes),
          projectId,
          fileId,
          status: "completed",
        });
        
        // Create task candidates
        const now = Date.now();
        const candidates = tasks.map((task: {
          title: string;
          description: string;
          suggestedProjectId: number | null;
          suggestedPriority: "low" | "medium" | "high";
          suggestedDueDays: number;
          confidence: number;
        }) => ({
          userId: ctx.user.id,
          recordingId: recording.id,
          title: task.title,
          description: task.description,
          suggestedProjectId: task.suggestedProjectId || projectId,
          suggestedFileId: fileId,
          suggestedPriority: task.suggestedPriority,
          suggestedDueDate: now + (task.suggestedDueDays * 24 * 60 * 60 * 1000),
          aiConfidence: task.confidence,
        }));
        
        if (candidates.length > 0) {
          await createTaskCandidates(candidates);
          
          // Notify owner about new tasks
          await notifyOwner({
            title: "新しいタスク候補が生成されました",
            content: `${candidates.length}件のタスク候補が音声メモから抽出されました。確認してください。`,
          });
        }
        
        // Update project context
        if (projectId) {
          await updateProjectContext(projectId, ctx.user.id,
            `議事録追加: ${meetingInfo.title}\n要約: ${structuredNotes.summary}`
          );
        }
        
        return {
          meetingInfo,
          structuredNotes,
          taskCount: candidates.length,
          projectId,
          fileId,
        };
      }),
  }),

  // ============ Task Candidate Router ============
  taskCandidate: router({
    pending: protectedProcedure.query(async ({ ctx }) => {
      return getPendingTaskCandidates(ctx.user.id);
    }),
    
    byRecording: protectedProcedure
      .input(z.object({ recordingId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getTaskCandidatesByRecording(input.recordingId, ctx.user.id);
      }),
    
    approve: protectedProcedure
      .input(z.object({
        id: z.number(),
        projectId: z.number().optional(),
        dueDate: z.number().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const candidate = await getTaskCandidateById(input.id, ctx.user.id);
        if (!candidate) throw new Error("Task candidate not found");
        
        // Mark as approved
        await updateTaskCandidate(input.id, ctx.user.id, true);
        
        const dueDate = input.dueDate || candidate.suggestedDueDate || (Date.now() + 7 * 24 * 60 * 60 * 1000);
        const projectId = input.projectId || candidate.suggestedProjectId;
        
        // Create actual task
        const task = await createTask({
          userId: ctx.user.id,
          projectId,
          recordingId: candidate.recordingId,
          title: candidate.title,
          description: candidate.description,
          status: "approved",
          priority: candidate.suggestedPriority || "medium",
          dueDate,
          aiGenerated: true,
          aiConfidence: candidate.aiConfidence,
        });
        
        // Create reminders
        await createReminders(task.id, ctx.user.id, dueDate);
        
        // Update project context if assigned
        if (projectId) {
          await updateProjectContext(projectId, ctx.user.id, 
            `タスク追加: ${task.title}\n説明: ${task.description || "なし"}`
          );
        }
        
        return task;
      }),
    
    reject: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await updateTaskCandidate(input.id, ctx.user.id, false);
        return { success: true };
      }),
    
    bulkDecide: protectedProcedure
      .input(z.object({
        decisions: z.array(z.object({
          id: z.number(),
          approved: z.boolean(),
          projectId: z.number().optional(),
          dueDate: z.number().optional(),
        }))
      }))
      .mutation(async ({ ctx, input }) => {
        const results = [];
        
        for (const decision of input.decisions) {
          if (decision.approved) {
            const candidate = await getTaskCandidateById(decision.id, ctx.user.id);
            if (!candidate) continue;
            
            await updateTaskCandidate(decision.id, ctx.user.id, true);
            
            const dueDate = decision.dueDate || candidate.suggestedDueDate || (Date.now() + 7 * 24 * 60 * 60 * 1000);
            const projectId = decision.projectId || candidate.suggestedProjectId;
            
            const task = await createTask({
              userId: ctx.user.id,
              projectId,
              recordingId: candidate.recordingId,
              title: candidate.title,
              description: candidate.description,
              status: "approved",
              priority: candidate.suggestedPriority || "medium",
              dueDate,
              aiGenerated: true,
              aiConfidence: candidate.aiConfidence,
            });
            
            await createReminders(task.id, ctx.user.id, dueDate);
            
            if (projectId) {
              await updateProjectContext(projectId, ctx.user.id,
                `タスク追加: ${task.title}`
              );
            }
            
            results.push({ id: decision.id, task });
          } else {
            await updateTaskCandidate(decision.id, ctx.user.id, false);
            results.push({ id: decision.id, rejected: true });
          }
        }
        
        // Notify owner about bulk decisions
        const approvedCount = results.filter(r => 'task' in r).length;
        if (approvedCount > 0) {
          await notifyOwner({
            title: "タスクが承認されました",
            content: `${approvedCount}件のタスクが承認され、カレンダーに追加されました。`,
          });
        }
        
        return results;
      }),
  }),

  // ============ Task Router ============
  task: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getTasksByUser(ctx.user.id);
    }),
    
    byProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getTasksByProject(input.projectId, ctx.user.id);
      }),
    
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        return getTaskById(input.id, ctx.user.id);
      }),
    
    calendar: protectedProcedure
      .input(z.object({
        startDate: z.number(),
        endDate: z.number(),
      }))
      .query(async ({ ctx, input }) => {
        return getApprovedTasksInRange(ctx.user.id, input.startDate, input.endDate);
      }),
    
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1).max(500),
        description: z.string().optional(),
        projectId: z.number().optional(),
        priority: z.enum(["low", "medium", "high"]).optional(),
        dueDate: z.number().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const task = await createTask({
          userId: ctx.user.id,
          projectId: input.projectId,
          title: input.title,
          description: input.description,
          status: "approved",
          priority: input.priority || "medium",
          dueDate: input.dueDate,
          aiGenerated: false,
        });
        
        if (input.dueDate) {
          await createReminders(task.id, ctx.user.id, input.dueDate);
        }
        
        return task;
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(500).optional(),
        description: z.string().optional(),
        projectId: z.number().nullable().optional(),
        priority: z.enum(["low", "medium", "high"]).optional(),
        dueDate: z.number().nullable().optional(),
        status: z.enum(["pending", "approved", "rejected", "completed"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        
        // Handle completion
        if (data.status === "completed") {
          (data as Record<string, unknown>).completedAt = Date.now();
        }
        
        return updateTask(id, ctx.user.id, data);
      }),
    
    complete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return updateTask(input.id, ctx.user.id, {
          status: "completed",
          completedAt: Date.now(),
        });
      }),
  }),

  // ============ File Router ============
  file: router({
    byProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getFilesByProject(input.projectId, ctx.user.id);
      }),
    
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        return getFileById(input.id, ctx.user.id);
      }),
    
    create: protectedProcedure
      .input(z.object({
        projectId: z.number(),
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        fileType: z.enum(["folder", "meeting_notes", "document"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        return createFile({
          userId: ctx.user.id,
          projectId: input.projectId,
          name: input.name,
          description: input.description,
          fileType: input.fileType || "meeting_notes",
          aiGenerated: false,
        });
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, ...data } = input;
        return updateFile(id, ctx.user.id, data);
      }),
  }),

  // ============ Meeting Note Router ============
  meetingNote: router({
    byFile: protectedProcedure
      .input(z.object({ fileId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getMeetingNotesByFile(input.fileId, ctx.user.id);
      }),
    
    byProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getMeetingNotesByProject(input.projectId, ctx.user.id);
      }),
    
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        return getMeetingNoteById(input.id, ctx.user.id);
      }),
    
    recent: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ ctx, input }) => {
        return getRecentMeetingNotes(ctx.user.id, input.limit || 10);
      }),
  }),
});

export type AppRouter = typeof appRouter;
