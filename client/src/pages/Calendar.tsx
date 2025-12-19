import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { 
  ChevronLeft, 
  ChevronRight, 
  Check,
  Clock,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
} from "date-fns";
import { ja } from "date-fns/locale";
import TaskEditDialog from "@/components/TaskEditDialog";

type Task = {
  id: number;
  title: string;
  description: string | null;
  status: "pending" | "approved" | "rejected" | "completed";
  priority: "low" | "medium" | "high";
  dueDate: number | null;
  projectId: number | null;
  completedAt: number | null;
};

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  
  const utils = trpc.useUtils();
  
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  
  const { data: tasks } = trpc.task.calendar.useQuery({
    startDate: calendarStart.getTime(),
    endDate: calendarEnd.getTime(),
  });

  const { data: projects } = trpc.project.list.useQuery();
  
  const completeMutation = trpc.task.complete.useMutation({
    onSuccess: () => {
      utils.task.calendar.invalidate();
    },
  });

  const projectMap = useMemo(() => {
    if (!projects) return {};
    return Object.fromEntries(projects.map(p => [p.id, p]));
  }, [projects]);

  const tasksByDate = useMemo(() => {
    if (!tasks) return {};
    const grouped: Record<string, Task[]> = {};
    tasks.forEach(task => {
      if (task.dueDate) {
        const dateKey = format(new Date(task.dueDate), "yyyy-MM-dd");
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push(task);
      }
    });
    return grouped;
  }, [tasks]);

  // 今日のタスク
  const todayKey = format(new Date(), "yyyy-MM-dd");
  const todayTasks = tasksByDate[todayKey] || [];
  const pendingTodayTasks = todayTasks.filter(t => t.status !== "completed");
  const completedTodayTasks = todayTasks.filter(t => t.status === "completed");

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  const weekDays = ["日", "月", "火", "水", "木", "金", "土"];

  const goToPrevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const goToNextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(new Date());
  };

  const selectedDateTasks = selectedDate 
    ? tasksByDate[format(selectedDate, "yyyy-MM-dd")] || []
    : [];

  const handleCompleteTask = async (taskId: number) => {
    await completeMutation.mutateAsync({ id: taskId });
  };

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      {/* Header */}
      <div className="container py-6 md:py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-6"
        >
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">
              {format(currentDate, "yyyy年 M月", { locale: ja })}
            </h1>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={goToToday}
              className="rounded-xl text-xs glass-card border-border/30 hover:bg-white/10"
            >
              今日
            </Button>
          </div>
          <div className="flex items-center gap-1">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={goToPrevMonth}
              className="rounded-xl hover:bg-white/10"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={goToNextMonth}
              className="rounded-xl hover:bg-white/10"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
        </motion.div>
      </div>

      <div className="container">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Calendar Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex-1"
          >
            <div className="rounded-2xl glass-card p-4">
              {/* Week day headers */}
              <div className="grid grid-cols-7 mb-2">
                {weekDays.map((day, i) => (
                  <div 
                    key={day} 
                    className={`
                      text-center text-xs font-medium py-2
                      ${i === 0 ? "text-red-400" : i === 6 ? "text-primary" : "text-muted-foreground"}
                    `}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar days */}
              <div className="grid grid-cols-7 gap-1">
                {days.map((day) => {
                  const dateKey = format(day, "yyyy-MM-dd");
                  const dayTasks = tasksByDate[dateKey] || [];
                  const isCurrentMonth = isSameMonth(day, currentDate);
                  const isSelected = selectedDate && isSameDay(day, selectedDate);
                  const dayIsToday = isToday(day);
                  const dayOfWeek = day.getDay();
                  
                  return (
                    <motion.button
                      key={dateKey}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedDate(day)}
                      className={`
                        relative aspect-square p-1 rounded-xl transition-all duration-200
                        ${isSelected 
                          ? "actory-gradient text-background shadow-md actory-glow-sm" 
                          : dayIsToday
                          ? "bg-primary/20"
                          : "hover:bg-white/10"
                        }
                        ${!isCurrentMonth ? "opacity-30" : ""}
                      `}
                    >
                      <span className={`
                        text-sm font-medium
                        ${dayOfWeek === 0 && !isSelected ? "text-red-400" : ""}
                        ${dayOfWeek === 6 && !isSelected ? "text-primary" : ""}
                      `}>
                        {format(day, "d")}
                      </span>
                      
                      {/* Task indicators */}
                      {dayTasks.length > 0 && (
                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                          {dayTasks.slice(0, 3).map((task, i) => {
                            const project = task.projectId ? projectMap[task.projectId] : null;
                            return (
                              <span
                                key={i}
                                className={`
                                  w-1.5 h-1.5 rounded-full
                                  ${task.status === "completed" ? "opacity-40" : ""}
                                `}
                                style={{ 
                                  backgroundColor: isSelected 
                                    ? "currentColor" 
                                    : project?.color || "oklch(0.72 0.12 178)" 
                                }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Today's Tasks Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-6"
            >
              <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary" />
                本日のタスク
                <span className="text-sm text-muted-foreground font-normal">
                  ({pendingTodayTasks.length}件)
                </span>
              </h2>
              
              {todayTasks.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center">
                  <Clock className="w-10 h-10 mx-auto mb-3 text-muted-foreground/50" />
                  <p className="text-muted-foreground text-sm">今日のタスクはありません</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingTodayTasks.map((task, index) => {
                    const project = task.projectId ? projectMap[task.projectId] : null;
                    return (
                      <motion.div
                        key={task.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="glass-card rounded-2xl p-4 card-hover cursor-pointer"
                        onClick={() => setEditingTask(task)}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCompleteTask(task.id);
                            }}
                            className="mt-0.5 w-5 h-5 rounded-full border-2 border-primary/50 flex items-center justify-center hover:bg-primary/20 transition-colors"
                          >
                          </button>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-sm truncate">{task.title}</h4>
                            <div className="flex items-center gap-2 mt-1">
                              {task.dueDate && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {format(new Date(task.dueDate), "HH:mm")}
                                </span>
                              )}
                              {project && (
                                <span 
                                  className="text-xs px-2 py-0.5 rounded-full"
                                  style={{ 
                                    backgroundColor: `${project.color || '#72c0b8'}20`,
                                    color: project.color || '#72c0b8'
                                  }}
                                >
                                  {project.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                  
                  {completedTodayTasks.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs text-muted-foreground mb-2">完了済み ({completedTodayTasks.length}件)</p>
                      {completedTodayTasks.map((task) => (
                        <div
                          key={task.id}
                          className="glass-card rounded-xl p-3 opacity-50"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-5 h-5 rounded-full bg-primary/30 flex items-center justify-center">
                              <Check className="w-3 h-3 text-primary" />
                            </div>
                            <span className="text-sm line-through">{task.title}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>

          {/* Selected date task list sidebar */}
          <AnimatePresence>
            {selectedDate && !isSameDay(selectedDate, new Date()) && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3 }}
                className="lg:w-80"
              >
                <div className="rounded-2xl glass-card p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-semibold">
                        {format(selectedDate, "M月d日（E）", { locale: ja })}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {selectedDateTasks.length}件のタスク
                      </p>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => setSelectedDate(null)}
                      className="rounded-xl w-8 h-8 hover:bg-white/10"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {selectedDateTasks.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="text-sm">タスクはありません</p>
                      </div>
                    ) : (
                      selectedDateTasks.map((task, index) => {
                        const project = task.projectId ? projectMap[task.projectId] : null;
                        const isCompleted = task.status === "completed";
                        
                        return (
                          <motion.div
                            key={task.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className={`
                              p-3 rounded-xl glass-card cursor-pointer card-hover
                              ${isCompleted ? "opacity-60" : ""}
                            `}
                            onClick={() => setEditingTask(task)}
                          >
                            <div className="flex items-start gap-3">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isCompleted) handleCompleteTask(task.id);
                                }}
                                className={`
                                  mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center
                                  transition-all duration-200
                                  ${isCompleted 
                                    ? "bg-primary/30 border-primary/30" 
                                    : "border-primary/50 hover:bg-primary/20"
                                  }
                                `}
                              >
                                {isCompleted && <Check className="w-3 h-3 text-primary" />}
                              </button>
                              <div className="flex-1 min-w-0">
                                <h4 className={`font-medium text-sm truncate ${isCompleted ? "line-through" : ""}`}>
                                  {task.title}
                                </h4>
                                <div className="flex items-center gap-2 mt-1">
                                  {task.dueDate && (
                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {format(new Date(task.dueDate), "HH:mm")}
                                    </span>
                                  )}
                                  {project && (
                                    <span 
                                      className="text-xs px-2 py-0.5 rounded-full"
                                      style={{ 
                                        backgroundColor: `${project.color || '#72c0b8'}20`,
                                        color: project.color || '#72c0b8'
                                      }}
                                    >
                                      {project.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Task Edit Dialog */}
      {editingTask && (
        <TaskEditDialog
          task={editingTask}
          projects={projects || []}
          onClose={() => setEditingTask(null)}
          onSave={() => {
            setEditingTask(null);
            utils.task.calendar.invalidate();
          }}
        />
      )}
    </div>
  );
}
