import type React from 'react';
import { cn } from '@/lib/utils';

interface PageContainerProps {
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '7xl' | 'full';
  className?: string;
  noPadding?: boolean;
  disableAnimation?: boolean;
  style?: React.CSSProperties;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  maxWidth = '7xl',
  className,
  noPadding = false,
  disableAnimation = false,
  style,
}) => {
  return (
    <div
      style={style}
      className={cn(
        'mx-auto w-full',
        !disableAnimation && 'animate-in fade-in duration-200 motion-reduce:animate-none',
        !noPadding && 'px-3 sm:px-4 md:px-6 pt-1 sm:pt-2 md:pt-3 pb-4 md:pb-6',
        maxWidth === 'sm' && 'max-w-sm',
        maxWidth === 'md' && 'max-w-md',
        maxWidth === 'lg' && 'max-w-lg',
        maxWidth === 'xl' && 'max-w-xl',
        maxWidth === '2xl' && 'max-w-2xl',
        maxWidth === '7xl' && 'max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1600px]',
        maxWidth === 'full' && 'max-w-full',
        className
      )}
    >
      {children}
    </div>
  );
};
