import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { 
  Calendar, 
  Folder, 
  ChevronRight,
  Clock,
  CheckCircle2,
  Sparkles
} from "lucide-react";
import { getLoginUrl } from "@/const";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  
  const { data: tasks } = trpc.task.list.useQuery(
    undefined,
    { enabled: isAuthenticated }
  );
  
  const { data: projects } = trpc.project.list.useQuery(
    undefined,
    { enabled: isAuthenticated }
  );

  const { data: pendingCandidates } = trpc.taskCandidate.pending.useQuery(
    undefined,
    { enabled: isAuthenticated }
  );

  // 今日のタスク
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const todayTasks = tasks?.filter(task => {
    if (!task.dueDate || task.status === 'completed') return false;
    const dueDate = new Date(task.dueDate);
    return dueDate >= today && dueDate < tomorrow;
  }) || [];

  const upcomingTasks = tasks?.filter(task => {
    if (!task.dueDate || task.status === 'completed') return false;
    const dueDate = new Date(task.dueDate);
    return dueDate >= tomorrow;
  }).slice(0, 3) || [];

  const pendingCount = pendingCandidates?.length || 0;

  // 時間帯に応じた挨拶
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "おはようございます";
    if (hour < 18) return "こんにちは";
    return "こんばんは";
  };

  if (loading) {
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

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md"
        >
          {/* Logo */}
          <motion.div
            animate={{
              filter: [
                "drop-shadow(0 0 20px oklch(0.72 0.12 178 / 0.3))",
                "drop-shadow(0 0 40px oklch(0.72 0.12 178 / 0.5))",
                "drop-shadow(0 0 20px oklch(0.72 0.12 178 / 0.3))",
              ],
            }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            className="mb-8"
          >
            <img 
              src="/actory-logo.png" 
              alt="Actory" 
              className="w-24 h-24 mx-auto object-contain"
            />
          </motion.div>
          
          <h1 className="text-3xl font-semibold mb-3 gradient-text">Actory</h1>
          <p className="text-muted-foreground mb-8">
            音声からアクションへ。<br />
            話すだけでタスクを自動生成。
          </p>
          
          <Button 
            onClick={() => window.location.href = getLoginUrl()}
            className="btn-teal px-8 py-6 text-base rounded-2xl"
          >
            ログインして始める
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="container py-8 md:py-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <p className="text-sm text-muted-foreground mb-1">
            {format(new Date(), "M月d日（E）", { locale: ja })}
          </p>
          <h1 className="text-2xl md:text-3xl font-semibold">
            {getGreeting()}、
            <span className="gradient-text">{user?.name?.split(' ')[0] || "ユーザー"}</span>
          </h1>
        </motion.div>

        {/* Quick Action - Record */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <button
            onClick={() => navigate("/record")}
            className="w-full glass-card-light rounded-3xl p-6 card-hover group"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl actory-gradient flex items-center justify-center actory-glow-sm group-hover:actory-glow transition-all duration-300">
                <img src="/actory-logo-transparent.png" alt="" className="w-9 h-9 object-contain" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="font-semibold text-lg">音声メモを録音</h3>
                <p className="text-sm text-muted-foreground">タップして開始</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all duration-300" />
            </div>
          </button>
        </motion.div>

        {/* Pending Tasks Alert */}
        {pendingCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-8"
          >
            <button
              onClick={() => navigate("/confirm")}
              className="w-full glass-card rounded-2xl p-4 card-hover group border-primary/30"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 text-left">
                  <p className="font-medium text-sm">
                    <span className="text-primary">{pendingCount}件</span>の新しいタスク候補
                  </p>
                  <p className="text-xs text-muted-foreground">確認して承認してください</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all duration-300" />
              </div>
            </button>
          </motion.div>
        )}

        {/* Today's Tasks */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg">今日のタスク</h2>
            <button 
              onClick={() => navigate("/calendar")}
              className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
            >
              すべて見る
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          
          {todayTasks.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm">今日のタスクはありません</p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayTasks.map((task, index) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 + index * 0.05 }}
                  className="glass-card rounded-2xl p-4 card-hover"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-sm truncate">{task.title}</h4>
                      {task.dueDate && (
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {format(new Date(task.dueDate), "HH:mm")}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Upcoming Tasks */}
        {upcomingTasks.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mb-8"
          >
            <h2 className="font-semibold text-lg mb-4">今後の予定</h2>
            <div className="space-y-3">
              {upcomingTasks.map((task, index) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.35 + index * 0.05 }}
                  className="glass-card rounded-2xl p-4 card-hover"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-muted-foreground mt-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-sm truncate">{task.title}</h4>
                      {task.dueDate && (
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(task.dueDate), "M/d（E）", { locale: ja })}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Quick Links */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="grid grid-cols-2 gap-4"
        >
          <button
            onClick={() => navigate("/calendar")}
            className="glass-card rounded-2xl p-5 card-hover text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
              <Calendar className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-medium text-sm">カレンダー</h3>
            <p className="text-xs text-muted-foreground mt-1">スケジュール確認</p>
          </button>
          
          <button
            onClick={() => navigate("/projects")}
            className="glass-card rounded-2xl p-5 card-hover text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
              <Folder className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-medium text-sm">プロジェクト</h3>
            <p className="text-xs text-muted-foreground mt-1">{projects?.length || 0}件</p>
          </button>
        </motion.div>
      </div>
    </div>
  );
}
