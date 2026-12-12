import React from 'react';

interface LogoProps {
  className?: string;
  variant?: 'tech' | 'cloud';
}

export const MeDoLogo: React.FC<LogoProps> = ({ className = 'h-12 w-auto', variant = 'cloud' }) => {
  if (variant === 'tech') {
    return (
      <img 
        src="/medo-tech-logo.png" 
        alt="MeDo Tech" 
        className={`${className} object-contain drop-shadow-lg`} 
      />
    );
  }

  return (
    <img 
      src="/medo-cloud-logo.png" 
      alt="MeDo Cloud Badr" 
      className={`${className} object-contain drop-shadow-lg`} 
    />
  );
};
