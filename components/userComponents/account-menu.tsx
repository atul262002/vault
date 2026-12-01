"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useClerk } from "@clerk/nextjs"
import { Bell, Check, CircleAlert, CreditCard, LogOut, Settings, type LucideIcon } from "lucide-react"
import { useUserContext } from "@/contexts/userContext"
import { cn } from "@/lib/utils"

export type AccountAction = {
    key: string
    label: string
    icon: LucideIcon
    onSelect?: () => void
    /** Short tag shown after the label, e.g. "Soon". */
    badge?: string
    tone?: "default" | "success" | "warning"
}

/**
 * The options shown under "Manage account", shared by the dashboard sidebar
 * and the mobile navbar so both always offer the same items.
 *
 * `beforeAction` runs first, so a Sheet can close itself before navigating or
 * opening Clerk's profile modal (a modal Sheet would otherwise swallow the
 * clicks on Clerk's modal).
 */
export function useAccountActions(beforeAction?: () => void) {
    const router = useRouter()
    const { signOut, openUserProfile } = useClerk()
    const { verified } = useUserContext()
    const [signingOut, setSigningOut] = useState(false)

    const run = (fn: () => void) => () => {
        beforeAction?.()
        fn()
    }

    const actions: AccountAction[] = [
        { key: "settings", label: "Account settings", icon: Settings, onSelect: run(() => openUserProfile()) },
        { key: "profile", label: "Profile & Payouts", icon: CreditCard, onSelect: run(() => router.push("/profile")) },
        { key: "notifications", label: "Notifications", icon: Bell, badge: "Soon" },
        verified
            ? { key: "verification", label: "Verified", icon: Check, tone: "success", onSelect: run(() => router.push("/profile")) }
            : { key: "verification", label: "Verification pending", icon: CircleAlert, tone: "warning", onSelect: run(() => router.push("/profile")) },
    ]

    const handleSignOut = async () => {
        setSigningOut(true)
        try {
            await signOut({ redirectUrl: "/" })
        } catch {
            setSigningOut(false)
        }
    }

    return { actions, signingOut, handleSignOut }
}

export const accountActionToneClass: Record<NonNullable<AccountAction["tone"]>, string> = {
    default: "",
    success: "text-green-600 dark:text-green-400",
    warning: "text-amber-600 dark:text-amber-400",
}

/**
 * Plain, touch-friendly list of the account options plus Sign out, for use
 * inside mobile sheets where nested dropdown menus are awkward to tap.
 */
export function AccountMenuList({ beforeAction, className }: { beforeAction?: () => void; className?: string }) {
    const { actions, signingOut, handleSignOut } = useAccountActions(beforeAction)

    return (
        <div className={cn("flex flex-col gap-1", className)}>
            {actions.map(({ key, label, icon: Icon, onSelect, badge, tone = "default" }) => (
                <button
                    key={key}
                    type="button"
                    onClick={onSelect}
                    disabled={!onSelect}
                    className={cn(
                        "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm transition-colors",
                        "hover:bg-accent hover:text-accent-foreground disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent",
                        accountActionToneClass[tone]
                    )}
                >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate">{label}</span>
                    {badge && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">{badge}</span>}
                </button>
            ))}
            <div className="my-1 h-px bg-border" />
            <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60"
            >
                <LogOut className="h-4 w-4 shrink-0" />
                {signingOut ? "Signing out..." : "Sign out"}
            </button>
        </div>
    )
}
