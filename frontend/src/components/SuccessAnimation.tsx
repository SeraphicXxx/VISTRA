import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

export interface SuccessAnimationProps {
    title: string;
    message?: string;
    /** Button label. If omitted, no button is shown. */
    actionLabel?: string;
    onAction?: () => void;
    /** Auto-close after this many ms. Omit to keep it open until the user acts. */
    autoCloseMs?: number;
    onClose?: () => void;
}

export function SuccessAnimation({
    title,
    message,
    actionLabel,
    onAction,
    autoCloseMs,
    onClose,
}: SuccessAnimationProps) {
    useEffect(() => {
        if (!autoCloseMs || !onClose) return;
        const timer = window.setTimeout(onClose, autoCloseMs);
        return () => window.clearTimeout(timer);
    }, [autoCloseMs, onClose]);

    // Close on Escape when a close handler is provided.
    useEffect(() => {
        if (!onClose) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-textPrimary/30 px-4 backdrop-blur-sm motion-safe:animate-[modal-fade_0.2s_ease-out]"
            onMouseDown={(e) => {
                // Clicking the backdrop dismisses, but only when a close handler exists.
                if (e.target === e.currentTarget && onClose) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="success-modal-title"
                aria-describedby={message ? "success-modal-message" : undefined}
                className="w-full max-w-sm rounded-3xl border border-border bg-surface p-7 text-center shadow-card motion-safe:animate-[modal-pop_0.3s_ease-out]"
            >
                <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
                    <span className="absolute inset-0 rounded-full bg-primary/15 motion-safe:animate-[success-ring_0.8s_ease-out_forwards]" />
                    <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-sm">
                        <Check className="h-7 w-7" strokeWidth={2.5} aria-hidden />
                    </span>
                </div>

                <h2
                    id="success-modal-title"
                    className="mt-5 font-heading text-xl font-semibold tracking-tight text-textPrimary"
                >
                    {title}
                </h2>

                {message && (
                    <p
                        id="success-modal-message"
                        className="mt-2 text-sm leading-relaxed text-textSecondary"
                    >
                        {message}
                    </p>
                )}

                {actionLabel && onAction && (
                    <button
                        type="button"
                        onClick={onAction}
                        autoFocus
                        className="mt-6 w-full rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primaryDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                        {actionLabel}
                    </button>
                )}
            </div>

            <style>{`
                @keyframes modal-fade {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes modal-pop {
                    from { opacity: 0; transform: scale(0.95) translateY(8px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }
                @keyframes success-ring {
                    from { transform: scale(0.6); opacity: 0; }
                    to { transform: scale(1.15); opacity: 1; }
                }
            `}</style>
        </div>,
        document.body
    );
}