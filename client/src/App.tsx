import { useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import SplashScreen from "./components/SplashScreen";
import Home from "./pages/Home";
import Record from "./pages/Record";
import TaskConfirm from "./pages/TaskConfirm";
import Calendar from "./pages/Calendar";
import Projects from "./pages/Projects";
import { useAuth } from "./_core/hooks/useAuth";
import { trpc } from "./lib/trpc";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Home as HomeIcon, 
  Mic, 
  Calendar as CalendarIcon, 
  Folder,
  Sparkles,
  LogOut,
  User
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";

function Navigation() {
  const [location, navigate] = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const { data: pendingCandidates } = trpc.taskCandidate.pending.useQuery(
    undefined,
    { enabled: isAuthenticated }
  );

  if (!isAuthenticated) return null;

  const pendingCount = pendingCandidates?.length || 0;

  // 録音を一番左に配置
  const navItems = [
    { path: "/record", icon: Mic, label: "録音" },
    { path: "/", icon: HomeIcon, label: "ホーム" },
    { path: "/confirm", icon: Sparkles, label: "確認", badge: pendingCount },
    { path: "/calendar", icon: CalendarIcon, label: "カレンダー" },
    { path: "/projects", icon: Folder, label: "プロジェクト" },
  ];

  return (
    <>
      {/* Desktop Navigation - Dark glass style */}
      <motion.nav 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="hidden md:flex fixed top-4 left-1/2 -translate-x-1/2 z-50"
      >
        <div className="flex items-center gap-1 px-2 py-2 rounded-2xl glass-card shadow-lg">
          {/* Logo */}
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all duration-300 hover:bg-white/10"
          >
            <img src="/actory-logo-transparent.png" alt="Actory" className="w-7 h-7 object-contain" />
            <span className="font-semibold text-sm gradient-text">Actory</span>
          </button>
          
          <div className="w-px h-6 bg-border/30 mx-1" />
          
          {/* Nav items */}
          {navItems.map((item) => {
            const isActive = location === item.path;
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`
                  relative flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium
                  transition-all duration-300
                  ${isActive 
                    ? "bg-primary/20 text-primary actory-glow-sm" 
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  }
                `}
              >
                <item.icon className="w-4 h-4" />
                <span className="hidden lg:inline">{item.label}</span>
                {item.badge && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full actory-gradient text-[10px] font-semibold flex items-center justify-center shadow-sm text-background">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          
          <div className="w-px h-6 bg-border/30 mx-1" />
          
          {/* User menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-white/5 transition-all duration-300">
                <div className="w-6 h-6 rounded-full actory-gradient flex items-center justify-center">
                  <User className="w-3.5 h-3.5 text-background" />
                </div>
                <span className="hidden lg:inline max-w-24 truncate">{user?.name || "ユーザー"}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 glass-card border-border/30">
              <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                {user?.email}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border/30" />
              <DropdownMenuItem onClick={() => logout()} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                ログアウト
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </motion.nav>

      {/* Mobile Bottom Navigation - Dark glass style */}
      <motion.nav 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="md:hidden fixed bottom-4 left-4 right-4 z-50"
      >
        <div className="flex items-center justify-around py-3 px-2 rounded-2xl glass-card shadow-lg">
          {navItems.map((item) => {
            const isActive = location === item.path;
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`
                  relative flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl
                  transition-all duration-300
                  ${isActive 
                    ? "text-primary" 
                    : "text-muted-foreground"
                  }
                `}
              >
                <div className={`
                  p-2 rounded-xl transition-all duration-300
                  ${isActive ? "bg-primary/20 actory-glow-sm" : ""}
                `}>
                  <item.icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-medium">{item.label}</span>
                {item.badge && item.badge > 0 && (
                  <span className="absolute top-0 right-2 w-4 h-4 rounded-full actory-gradient text-[9px] font-semibold flex items-center justify-center text-background">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </motion.nav>

      {/* Spacers */}
      <div className="hidden md:block h-20" />
    </>
  );
}

function Router() {
  return (
    <AnimatePresence mode="wait">
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/record" component={Record} />
        <Route path="/confirm" component={TaskConfirm} />
        <Route path="/calendar" component={Calendar} />
        <Route path="/projects" component={Projects} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </AnimatePresence>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster 
            position="top-center"
            toastOptions={{
              className: "glass-card border-border/30",
            }}
          />
          
          {/* Splash Screen */}
          {showSplash && (
            <SplashScreen onComplete={() => setShowSplash(false)} minDuration={2200} />
          )}
          
          {/* Main App */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: showSplash ? 0 : 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="min-h-screen flex flex-col actory-gradient-bg"
          >
            <Navigation />
            <main className="flex-1 pb-24 md:pb-8">
              <Router />
            </main>
          </motion.div>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
