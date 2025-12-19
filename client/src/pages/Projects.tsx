import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  Plus, 
  Folder, 
  Loader2,
  MoreHorizontal,
  Archive,
  Edit2,
  CheckCircle2,
  Clock
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const PROJECT_COLORS = [
  "#72c0b8", // Actory teal
  "#5ba3b8", // Blue teal
  "#8bc4c0", // Light teal
  "#4a9b8f", // Deep teal
  "#6bb5c9", // Sky blue
  "#7fc4a8", // Mint
  "#9fc4b8", // Sage
  "#5c9ead", // Ocean
];

export default function Projects() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<{
    id: number;
    name: string;
    description: string | null;
    color: string | null;
  } | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    color: PROJECT_COLORS[0],
  });

  const utils = trpc.useUtils();
  const { data: projects, isLoading } = trpc.project.list.useQuery();
  const { data: projectTasks } = trpc.task.byProject.useQuery(
    { projectId: selectedProjectId! },
    { enabled: !!selectedProjectId }
  );
  
  const createMutation = trpc.project.create.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      setIsCreateOpen(false);
      setNewProject({ name: "", description: "", color: PROJECT_COLORS[0] });
      toast.success("プロジェクトを作成しました");
    },
  });

  const updateMutation = trpc.project.update.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      setEditingProject(null);
      toast.success("プロジェクトを更新しました");
    },
  });

  const archiveMutation = trpc.project.update.useMutation({
    onSuccess: () => {
      utils.project.list.invalidate();
      toast.success("プロジェクトをアーカイブしました");
    },
  });

  const handleCreate = async () => {
    if (!newProject.name.trim()) return;
    await createMutation.mutateAsync({
      name: newProject.name,
      description: newProject.description || undefined,
      color: newProject.color,
    });
  };

  const handleUpdate = async () => {
    if (!editingProject || !editingProject.name.trim()) return;
    await updateMutation.mutateAsync({
      id: editingProject.id,
      name: editingProject.name,
      description: editingProject.description || undefined,
      color: editingProject.color || undefined,
    });
  };

  const handleArchive = async (id: number) => {
    await archiveMutation.mutateAsync({ id, isArchived: true });
  };

  const selectedProject = projects?.find(p => p.id === selectedProjectId);
  const completedTasks = projectTasks?.filter(t => t.status === "completed") || [];
  const pendingTasks = projectTasks?.filter(t => t.status !== "completed") || [];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      {/* Header */}
      <div className="container py-6 md:py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6"
        >
          <h1 className="text-2xl font-semibold">プロジェクト</h1>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl btn-teal">
                <Plus className="w-4 h-4 mr-2" />
                新規作成
              </Button>
            </DialogTrigger>
            <DialogContent className="glass-card border-border/30 sm:max-w-md">
              <DialogHeader>
                <DialogTitle>新しいプロジェクト</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">プロジェクト名</Label>
                  <Input
                    id="name"
                    value={newProject.name}
                    onChange={(e) => setNewProject(p => ({ ...p, name: e.target.value }))}
                    placeholder="プロジェクト名を入力"
                    className="glass-card border-border/30 rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">説明</Label>
                  <Textarea
                    id="description"
                    value={newProject.description}
                    onChange={(e) => setNewProject(p => ({ ...p, description: e.target.value }))}
                    placeholder="プロジェクトの説明（任意）"
                    rows={3}
                    className="glass-card border-border/30 rounded-xl resize-none"
                  />
                </div>
                <div className="space-y-2">
                  <Label>カラー</Label>
                  <div className="flex gap-2 flex-wrap">
                    {PROJECT_COLORS.map((color) => (
                      <button
                        key={color}
                        onClick={() => setNewProject(p => ({ ...p, color }))}
                        className={`
                          w-8 h-8 rounded-full transition-all duration-200
                          ${newProject.color === color 
                            ? "ring-2 ring-offset-2 ring-offset-background ring-primary scale-110" 
                            : "hover:scale-105"
                          }
                        `}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsCreateOpen(false)} className="rounded-xl">
                  キャンセル
                </Button>
                <Button 
                  onClick={handleCreate} 
                  disabled={createMutation.isPending || !newProject.name.trim()}
                  className="btn-teal rounded-xl"
                >
                  {createMutation.isPending && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  作成
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </motion.div>
      </div>

      <div className="container">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Project List */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:w-80"
          >
            {!projects || projects.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 text-center">
                <Folder className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
                <p className="text-muted-foreground text-sm mb-4">プロジェクトがありません</p>
                <Button onClick={() => setIsCreateOpen(true)} variant="outline" className="rounded-xl">
                  最初のプロジェクトを作成
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {projects.map((project, index) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <button
                      onClick={() => setSelectedProjectId(project.id)}
                      className={`
                        w-full glass-card rounded-2xl p-4 text-left card-hover
                        ${selectedProjectId === project.id ? "ring-2 ring-primary/50" : ""}
                      `}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-10 h-10 rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: `${project.color || PROJECT_COLORS[0]}20` }}
                        >
                          <Folder 
                            className="w-5 h-5"
                            style={{ color: project.color || PROJECT_COLORS[0] }}
                          />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-sm truncate">{project.name}</h3>
                          {project.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {project.description}
                            </p>
                          )}
                        </div>
                        
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="w-8 h-8 rounded-lg hover:bg-white/10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="glass-card border-border/30">
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              setEditingProject(project);
                            }}>
                              <Edit2 className="w-4 h-4 mr-2" />
                              編集
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleArchive(project.id);
                              }}
                              className="text-red-400"
                            >
                              <Archive className="w-4 h-4 mr-2" />
                              アーカイブ
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Project Detail */}
          <div className="flex-1">
            <AnimatePresence mode="wait">
              {selectedProject ? (
                <motion.div
                  key={selectedProject.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="glass-card rounded-2xl p-6"
                >
                  <div className="flex items-center gap-4 mb-6">
                    <div 
                      className="w-14 h-14 rounded-2xl flex items-center justify-center"
                      style={{ backgroundColor: `${selectedProject.color || PROJECT_COLORS[0]}20` }}
                    >
                      <Folder 
                        className="w-7 h-7" 
                        style={{ color: selectedProject.color || PROJECT_COLORS[0] }}
                      />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold">{selectedProject.name}</h2>
                      <p className="text-sm text-muted-foreground">
                        {projectTasks?.length || 0}件のタスク • {completedTasks.length}件完了
                      </p>
                    </div>
                  </div>

                  {/* Progress */}
                  {projectTasks && projectTasks.length > 0 && (
                    <div className="mb-6">
                      <div className="flex items-center justify-between text-sm mb-2">
                        <span className="text-muted-foreground">進捗</span>
                        <span className="font-medium">
                          {Math.round((completedTasks.length / projectTasks.length) * 100)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted/30 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(completedTasks.length / projectTasks.length) * 100}%` }}
                          className="h-full rounded-full actory-gradient"
                        />
                      </div>
                    </div>
                  )}

                  {/* Tasks */}
                  <div className="space-y-4">
                    {pendingTasks.length > 0 && (
                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                          <Clock className="w-4 h-4" />
                          進行中 ({pendingTasks.length})
                        </h3>
                        <div className="space-y-2">
                          {pendingTasks.map((task) => (
                            <div
                              key={task.id}
                              className="glass-card rounded-xl p-3 card-hover"
                            >
                              <div className="flex items-center gap-3">
                                <div 
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: selectedProject.color || PROJECT_COLORS[0] }}
                                />
                                <span className="text-sm">{task.title}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {completedTasks.length > 0 && (
                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          完了 ({completedTasks.length})
                        </h3>
                        <div className="space-y-2">
                          {completedTasks.map((task) => (
                            <div
                              key={task.id}
                              className="glass-card rounded-xl p-3 opacity-50"
                            >
                              <div className="flex items-center gap-3">
                                <CheckCircle2 className="w-4 h-4 text-primary" />
                                <span className="text-sm line-through">{task.title}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {projectTasks?.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">
                        <p className="text-sm">このプロジェクトにはまだタスクがありません</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-card rounded-2xl p-12 text-center"
                >
                  <Folder className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
                  <p className="text-muted-foreground">
                    プロジェクトを選択してください
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingProject} onOpenChange={() => setEditingProject(null)}>
        <DialogContent className="glass-card border-border/30 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>プロジェクトを編集</DialogTitle>
          </DialogHeader>
          {editingProject && (
            <>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">プロジェクト名</Label>
                  <Input
                    id="edit-name"
                    value={editingProject.name}
                    onChange={(e) => setEditingProject(p => p ? { ...p, name: e.target.value } : null)}
                    className="glass-card border-border/30 rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-description">説明</Label>
                  <Textarea
                    id="edit-description"
                    value={editingProject.description || ""}
                    onChange={(e) => setEditingProject(p => p ? { ...p, description: e.target.value } : null)}
                    rows={3}
                    className="glass-card border-border/30 rounded-xl resize-none"
                  />
                </div>
                <div className="space-y-2">
                  <Label>カラー</Label>
                  <div className="flex gap-2 flex-wrap">
                    {PROJECT_COLORS.map((color) => (
                      <button
                        key={color}
                        onClick={() => setEditingProject(p => p ? { ...p, color } : null)}
                        className={`
                          w-8 h-8 rounded-full transition-all duration-200
                          ${editingProject.color === color 
                            ? "ring-2 ring-offset-2 ring-offset-background ring-primary scale-110" 
                            : "hover:scale-105"
                          }
                        `}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditingProject(null)} className="rounded-xl">
                  キャンセル
                </Button>
                <Button 
                  onClick={handleUpdate} 
                  disabled={updateMutation.isPending || !editingProject.name.trim()}
                  className="btn-teal rounded-xl"
                >
                  {updateMutation.isPending && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  保存
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
