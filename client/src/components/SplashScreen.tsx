import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

type Props = {
  onComplete: () => void;
  minDuration?: number;
};

export default function SplashScreen({ onComplete, minDuration = 2000 }: Props) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onComplete, 500);
    }, minDuration);

    return () => clearTimeout(timer);
  }, [onComplete, minDuration]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
          style={{
            background: "linear-gradient(135deg, oklch(0.14 0.04 205), oklch(0.17 0.045 195), oklch(0.15 0.04 200))",
          }}
        >
          {/* Animated floating orbs */}
          <div className="absolute inset-0 overflow-hidden">
            <motion.div
              animate={{
                x: [0, 40, -30, 0],
                y: [0, -50, 30, 0],
                scale: [1, 1.15, 0.9, 1],
              }}
              transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-1/4 left-1/4 w-72 h-72 rounded-full"
              style={{
                background: "radial-gradient(circle, oklch(0.72 0.12 178 / 0.35), transparent 70%)",
                filter: "blur(50px)",
              }}
            />
            <motion.div
              animate={{
                x: [0, -50, 40, 0],
                y: [0, 40, -40, 0],
                scale: [1, 0.85, 1.1, 1],
              }}
              transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
              className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full"
              style={{
                background: "radial-gradient(circle, oklch(0.65 0.11 182 / 0.3), transparent 70%)",
                filter: "blur(60px)",
              }}
            />
            <motion.div
              animate={{
                x: [0, 30, -40, 0],
                y: [0, -30, 50, 0],
                scale: [1, 1.1, 0.95, 1],
              }}
              transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-1/2 right-1/3 w-56 h-56 rounded-full"
              style={{
                background: "radial-gradient(circle, oklch(0.78 0.1 175 / 0.25), transparent 70%)",
                filter: "blur(45px)",
              }}
            />
          </div>

          {/* Logo container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ 
              duration: 0.8, 
              ease: [0.16, 1, 0.3, 1],
              delay: 0.2 
            }}
            className="relative flex flex-col items-center"
          >
            {/* Logo with glow effect */}
            <motion.div
              animate={{
                filter: [
                  "drop-shadow(0 0 30px oklch(0.72 0.12 178 / 0.4))",
                  "drop-shadow(0 0 60px oklch(0.72 0.12 178 / 0.6))",
                  "drop-shadow(0 0 30px oklch(0.72 0.12 178 / 0.4))",
                ],
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <img
                src="/actory-logo-transparent.png"
                alt="Actory"
                className="w-36 h-36 md:w-44 md:h-44 object-contain"
              />
            </motion.div>

            {/* App name */}
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.5 }}
              className="mt-6 text-2xl font-semibold tracking-tight gradient-text"
            >
              Actory
            </motion.h1>

            {/* Loading indicator */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9, duration: 0.5 }}
              className="mt-6"
            >
              <div className="flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: "oklch(0.72 0.12 178)" }}
                    animate={{
                      scale: [1, 1.4, 1],
                      opacity: [0.4, 1, 0.4],
                    }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.15,
                      ease: "easeInOut",
                    }}
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
