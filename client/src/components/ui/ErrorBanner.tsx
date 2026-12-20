import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBannerProps {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function ErrorBanner({
  title = 'Action Failed',
  message,
  code,
  onRetry,
  onDismiss,
}: ErrorBannerProps) {
  const isConfigIssue = code === 'GEMINI_NOT_CONFIGURED' || code === 'GEMINI_AUTH_ERROR';

  return (
    <div className="border-2 border-[#171613] bg-[#FFF5F2] p-5 brutal-shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="bg-[#F04B2B] text-white p-2.5 shrink-0 w-fit border-2 border-[#171613]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold uppercase tracking-wider text-sm text-[#171613]">
              {title}
            </h3>
            {code && (
              <span className="font-mono text-[11px] bg-[#171613] text-[#F3F0E7] px-2 py-0.5">
                {code}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-[#171613]/90 leading-relaxed">{message}</p>
          {isConfigIssue && (
            <div className="mt-3 bg-[#171613] text-[#F3F0E7] p-3 font-mono text-xs overflow-x-auto">
              <div># Add your Gemini API key in .env (project root or server/.env):</div>
              <div className="text-[#F3C744] mt-1">GEMINI_API_KEY=your_actual_gemini_api_key</div>
              <div className="text-[#F3F0E7]/70 mt-1">GEMINI_MODEL=gemini-3.5-flash-lite</div>
            </div>
          )}
          {(onRetry || onDismiss) && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {onRetry && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={onRetry}
                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  Retry
                </Button>
              )}
              {onDismiss && (
                <Button type="button" size="sm" variant="outline" onClick={onDismiss}>
                  Dismiss
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

