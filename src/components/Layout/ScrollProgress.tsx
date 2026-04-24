import { useScrollProgress } from '../../hooks/useScrollProgress';

export const ScrollProgress = () => {
  const progress = useScrollProgress();

  return (
    <div
      className="scroll-progress"
      id="progress-bar"
      style={{ width: `${progress}%` }}
    ></div>
  );
};
