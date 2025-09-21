import React, { useEffect } from 'react';
import { Award, Gem, Crown, Star, Lock, CheckCircle2, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils'; // Assuming this utility exists from shadcn/ui
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';

type AchievementTier = 'Common' | 'Rare' | 'Epic' | 'Legendary';

interface Achievement {
  name: string;
  tier: AchievementTier;
  unlocked: boolean;
  progress?: {
    current: number;
    total: number;
  };
  description: string;
  unlockedDate?: Date;
}

const achievementsData: Achievement[] = [
  { name: 'Cosmic Initiate', tier: 'Common', unlocked: true, description: 'Begin your journey into the cosmos.', unlockedDate: new Date('2023-10-26') },
  { name: 'Mystical Explorer', tier: 'Rare', unlocked: false, progress: { current: 3, total: 4 }, description: 'Explore different mystical arts.' },
  { name: 'Dedicated Seeker', tier: 'Rare', unlocked: true, description: 'Complete your first full week of daily insights.', unlockedDate: new Date('2023-11-05') },
  { name: 'Wisdom Collector', tier: 'Epic', unlocked: false, progress: { current: 47, total: 50 }, description: 'Unlock 50 unique insights.' },
  { name: 'Reading Master', tier: 'Epic', unlocked: false, progress: { current: 23, total: 25 }, description: 'Perform 25 detailed readings.' },
  { name: 'Cosmic Sage', tier: 'Legendary', unlocked: false, description: 'Achieve mastery across all mystical disciplines.' },
];

const tierStyles: Record<AchievementTier, { badge: string; border: string; text: string; progress: string; Icon: React.ElementType; glow?: string }> = {
  Common: { badge: 'bg-gray-500 text-gray-100', border: 'border-gray-500/30', text: 'text-gray-400', progress: 'bg-gray-500', Icon: Award },
  Rare: { badge: 'bg-gray-400 text-gray-900', border: 'border-gray-400/30', text: 'text-gray-300', progress: 'bg-gray-400', Icon: Gem },
  Epic: { badge: 'bg-yellow-500 text-yellow-950', border: 'border-yellow-500/30', text: 'text-yellow-400', progress: 'bg-yellow-500', Icon: Crown },
  Legendary: { badge: 'bg-white text-black', border: 'border-white/40', text: 'text-white', progress: 'bg-white', Icon: Star, glow: 'shadow-[0_0_15px_rgba(255,255,255,0.3)]' },
};

const AchievementCard: React.FC<{ achievement: Achievement }> = ({ achievement }) => {
  const isLocked = !achievement.unlocked;
  const progressPercent = achievement.progress
    ? (achievement.progress.current / achievement.progress.total) * 100
    : 0;
  const styles = tierStyles[achievement.tier];
  const Icon = styles.Icon;

  return (
    <div
      className={cn(
        "relative flex flex-col p-4 border rounded-lg aspect-square transition-all duration-300 group bg-[#f8f9fa] dark:bg-[#111111]",
        isLocked 
          ? 'border-neutral-200 dark:border-neutral-800 opacity-50' 
          : `${styles.border} ${styles.glow} hover:scale-105 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:shadow-lg hover:shadow-black/30`
      )}
    >
      <div className="flex-1 flex flex-col items-center justify-center text-center">
        <div className={cn("w-14 h-14 mb-3 rounded-full flex items-center justify-center", isLocked ? 'bg-neutral-800' : 'bg-black/30')}>
          {isLocked ? <Lock size={28} className="text-neutral-500" /> : <Icon size={28} className={styles.text} />}
        </div>
        <h3 className={cn("font-bold text-sm", isLocked ? 'text-neutral-500' : 'text-black dark:text-white')}>{achievement.name}</h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 h-8">{achievement.description}</p>
      </div>
      
      <div className="h-12 mt-2 flex flex-col justify-end w-full">
        {isLocked && achievement.progress ? (
          <>
            <Progress value={progressPercent} className={cn("h-1.5", styles.progress)} indicatorClassName={styles.progress} />
            <p className="text-xs text-center text-neutral-500 mt-1.5">
              {achievement.progress.current}/{achievement.progress.total}
            </p>
          </>
        ) : achievement.unlockedDate ? (
          <p className="text-xs text-center text-green-600 dark:text-green-400">
            Unlocked: {achievement.unlockedDate.toLocaleDateString()}
          </p>
        ) : <div />}
      </div>

      <div className={cn("absolute top-2 right-2 text-xs font-bold px-2 py-0.5 rounded-full", styles.badge)}>
        {achievement.tier}
      </div>
    </div>
  );
};

const StatsOverviewCard = () => {
  const unlockedCount = achievementsData.filter(a => a.unlocked).length;
  const totalCount = achievementsData.length;
  const progress = (unlockedCount / totalCount) * 100;

  return (
    <div className="bg-[#f8f9fa] dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-bold text-lg flex items-center gap-2"><Trophy size={20} className="text-yellow-400" /> Achievement Progress</h2>
        <span className="font-mono text-lg">{unlockedCount}/{totalCount}</span>
      </div>
      <Progress value={progress} className="h-2 bg-yellow-500" indicatorClassName="bg-yellow-500" />
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">Unlock all achievements to become a Cosmic Sage!</p>
    </div>
  );
}

export const AchievementsScreen: React.FC = () => {
  // Simulate unlocking an achievement
  useEffect(() => {
    const hasShownToast = sessionStorage.getItem('achievementToastShown');
    if (!hasShownToast) {
      const timer = setTimeout(() => {
        toast.success("Achievement Unlocked!", {
          description: "You've earned 'Dedicated Seeker'.",
          icon: <Trophy className="text-yellow-400" />,
        });
        sessionStorage.setItem('achievementToastShown', 'true');
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <div className="p-4 sm:p-6 md:p-8 bg-white dark:bg-black text-black dark:text-white font-sans">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2 tracking-tight">Achievements</h1>
          <p className="text-neutral-500 dark:text-neutral-400 max-w-lg mx-auto">Unlock milestones on your cosmic journey and prove your mastery.</p>
        </div>
        <div className="mb-8">
          <StatsOverviewCard />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-5">
          {achievementsData.map((ach, index) => (
            <AchievementCard key={index} achievement={ach} />
          ))}
        </div>
      </div>
    </div>
  );
};