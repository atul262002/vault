"use client"

import { ChevronsUpDown, ChevronUp, LogOut, UserCog } from "lucide-react"

import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@/components/ui/avatar"
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "@/components/ui/sidebar"
import { useUser } from "@clerk/nextjs"
import {
    AccountMenuList,
    accountActionToneClass,
    useAccountActions,
} from "@/components/userComponents/account-menu"
import { cn } from "@/lib/utils"

function UserSummary() {
    const { user } = useUser()
    const initials = (user?.firstName?.[0] ?? user?.emailAddresses[0]?.emailAddress?.[0] ?? "U").toUpperCase()
    return (
        <>
            <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage src={user?.imageUrl} alt={user?.firstName ?? "Account"} />
                <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
            </Avatar>
            <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{user?.firstName}</span>
                <span className="truncate text-xs">{user?.emailAddresses[0]?.emailAddress}</span>
            </div>
        </>
    )
}

export function NavUser() {
    const { isMobile, setOpenMobile } = useSidebar()

    // On phones the sidebar is a Sheet, where a dropdown with a nested submenu
    // is fiddly to tap. Expand the options inline instead.
    if (isMobile) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <Collapsible className="group/account rounded-lg border bg-sidebar-accent/40">
                        <CollapsibleTrigger asChild>
                            <SidebarMenuButton size="lg" className="h-auto py-2">
                                <UserSummary />
                                <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                                    <UserCog className="size-4" />
                                    <ChevronUp className="size-4 transition-transform group-data-[state=closed]/account:rotate-180" />
                                </span>
                            </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <p className="px-3 pt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Manage account
                            </p>
                            <AccountMenuList className="p-1" beforeAction={() => setOpenMobile(false)} />
                        </CollapsibleContent>
                    </Collapsible>
                </SidebarMenuItem>
            </SidebarMenu>
        )
    }

    return <DesktopNavUser />
}

function DesktopNavUser() {
    const { actions, signingOut, handleSignOut } = useAccountActions()

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                        >
                            <UserSummary />
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                        side="right"
                        align="end"
                        sideOffset={4}
                    >
                        <DropdownMenuLabel className="p-0 font-normal">
                            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                                <UserSummary />
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuSub>
                            <DropdownMenuSubTrigger className="gap-2">
                                <UserCog className="h-4 w-4" />
                                Manage account
                            </DropdownMenuSubTrigger>
                            <DropdownMenuSubContent className="min-w-52 rounded-lg">
                                {actions.map(({ key, label, icon: Icon, onSelect, badge, tone = "default" }) => (
                                    <DropdownMenuItem
                                        key={key}
                                        disabled={!onSelect}
                                        onClick={onSelect}
                                        className={cn(accountActionToneClass[tone])}
                                    >
                                        <Icon className={cn(accountActionToneClass[tone])} />
                                        <span className="flex-1">{label}</span>
                                        {badge && (
                                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                                                {badge}
                                            </span>
                                        )}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuSubContent>
                        </DropdownMenuSub>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled={signingOut} onClick={handleSignOut}>
                            <LogOut />
                            {signingOut ? "Signing out..." : "Sign out"}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    )
}
