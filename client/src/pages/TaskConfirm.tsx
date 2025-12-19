import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Loader2, Check, X, ChevronLeft, Sparkles, Calendar } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

type Decision = {
  id: number;
  approved: boolean;
};

export default function TaskConfirm() {
  const [, navigate] = useLocation();
  const [decisions, setDecisions] = useState<Record<number, boolean>>({});
  
  const { data: candidates, isLoading } = trpc.taskCandidate.pending.useQuery();
  const { data: projects } = trpc.project.list.useQuery();
  const bulkDecideMutation = trpc.taskCandidate.bulkDecide.useMutation();

  const projectMap = useMemo(() => {
    if (!projects) return {};
    return Object.fromEntries(projects.map(p => [p.id, p]));
  }, [projects]);

  const toggleDecision = (id: number) => {
    setDecisions(prev => ({
      ...prev,
      [id]: prev[id] === undefined ? true : !prev[id],
    }));
  };

  const getDecision = (id: number): boolean | undefined => {
    return decisions[id];
  };

  const handleSubmit = async () => {
    if (!candidates) return;
    
    const decisionsToSubmit: Decision[] = candidates.map(c => ({
      id: c.id,
      approved: decisions[c.id] ?? false,
    }));
    
    try {
      await bulkDecideMutation.mutateAsync({ decisions: decisionsToSubmit });
      
      const approvedCount = decisionsToSubmit.filter(d => d.approved).length;
      toast.success(`${approvedCount}件のタスクを追加しました`);
      
      navigate("/calendar");
    } catch (error) {
      toast.error("エラーが発生しました");
      console.error(error);
    }
  };

  const approvedCount = Object.values(decisions).filter(Boolean).length;
  const hasDecisions = candidates && candidates.length > 0;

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

  if (!hasDecisions) {
    return (
      <div className="min-h-screen pb-24 md:pb-8">
        <div className="container py-6 md:py-8">
          <button 
            onClick={() => navigate("/")}
            className="flex items-center gap-1 text-muted-foreground hover:text-foreground mb-4 transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-sm">戻る</span>
          </button>
        </div>
        
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-16 max-w-md mx-auto"
          >
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Check className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-medium mb-2">確認待ちのタスクはありません</h2>
            <p className="text-muted-foreground text-sm mb-6">
              音声メモを録音するとタスク候補が表示されます
            </p>
            <Button onClick={() => navigate("/record")} className="btn-teal rounded-xl">
              録音を開始
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-32 md:pb-8">
      {/* Header */}
      <div className="container py-6 md:py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <button 
            onClick={() => navigate("/")}
            className="flex items-center gap-1 text-muted-foreground hover:text-foreground mb-4 transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-sm">戻る</span>
          </button>
          
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">タスク候補</h1>
              <p className="text-sm text-muted-foreground">
                追加するタスクをオンにしてください
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="container">
        <div className="max-w-2xl mx-auto space-y-3">
          <AnimatePresence>
            {candidates?.map((candidate, index) => {
              const isApproved = getDecision(candidate.id);
              const project = candidate.suggestedProjectId 
                ? projectMap[candidate.suggestedProjectId] 
                : null;
              
              return (
                <motion.div
                  key={candidate.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  onClick={() => toggleDecision(candidate.id)}
                  className={`
                    glass-card p-4 rounded-2xl cursor-pointer card-hover
                    ${isApproved === true 
                      ? "ring-2 ring-primary/50" 
                      : isApproved === false
                      ? "opacity-50"
                      : ""
                    }
                  `}
                >
                  <div className="flex items-start gap-4">
                    {/* Toggle */}
                    <div className="pt-0.5" onClick={e => e.stopPropagation()}>
                      <Switch
                        checked={isApproved ?? false}
                        onCheckedChange={() => toggleDecision(candidate.id)}
                      />
                    </div>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className={`
                          font-medium leading-tight
                          ${isApproved === false ? "line-through text-muted-foreground" : ""}
                        `}>
                          {candidate.title}
                        </h3>
                        {candidate.aiConfidence && candidate.aiConfidence >= 80 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary/20 text-primary">
                            {candidate.aiConfidence}%
                          </span>
                        )}
                      </div>
                      
                      {candidate.description && (
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                          {candidate.description}
                        </p>
                      )}
                      
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                        {project && (
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span 
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: project.color || "#72c0b8" }}
                            />
                            {project.name}
                          </span>
                        )}
                        {candidate.suggestedDueDate && (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Calendar className="w-3 h-3" />
                            {new Date(candidate.suggestedDueDate).toLocaleDateString("ja-JP", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        )}
                        {candidate.suggestedPriority && (
                          <span className={`
                            px-1.5 py-0.5 rounded text-[10px] font-medium
                            ${candidate.suggestedPriority === "high" 
                              ? "bg-red-500/20 text-red-400"
                              : candidate.suggestedPriority === "medium"
                              ? "bg-yellow-500/20 text-yellow-400"
                              : "bg-muted/30 text-muted-foreground"
                            }
                          `}>
                            {candidate.suggestedPriority === "high" ? "高" 
                              : candidate.suggestedPriority === "medium" ? "中" : "低"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom action bar */}
      <motion.div
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
        className="fixed bottom-20 md:bottom-4 left-4 right-4 z-40"
      >
        <div className="max-w-2xl mx-auto">
          <div className="glass-card flex items-center gap-3 p-3 rounded-2xl">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/")}
              className="rounded-xl"
            >
              <X className="w-4 h-4 mr-1" />
              キャンセル
            </Button>
            
            <div className="flex-1 text-center text-sm text-muted-foreground">
              {approvedCount} / {candidates?.length} 選択
            </div>
            
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={bulkDecideMutation.isPending}
              className="btn-teal rounded-xl min-w-24"
            >
              {bulkDecideMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4 mr-1" />
                  確定
                </>
              )}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
