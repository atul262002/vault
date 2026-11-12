"use client"

import {
    Bell,
    Check,
    ChevronsUpDown,
    CreditCard,
    LogOut,
    Settings,
    UserCog,
} from "lucide-react"

import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@/components/ui/avatar"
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
import { useClerk, useUser } from "@clerk/nextjs"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { useUserContext } from "@/contexts/userContext"
import { IconExclamationCircle } from "@tabler/icons-react"



export function NavUser({
    //   users,
}: {
    user: {
        name: string
        email: string
        avatar: string
    }
}) {
    const { isMobile } = useSidebar()
    const { user } = useUser()
    const { signOut, openUserProfile } = useClerk()
    const router = useRouter()
    const { verified } = useUserContext()
    const [signingOut, setSigningOut] = useState(false)
    const initials = (user?.firstName?.[0] ?? user?.emailAddresses[0]?.emailAddress?.[0] ?? "U").toUpperCase()
    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                        >
                            <Avatar className="h-8 w-8 rounded-lg">
                                <AvatarImage src={user?.imageUrl} alt={user?.firstName ?? "Account"} />
                                <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
                            </Avatar>
                            <div className="grid flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-semibold">{user?.firstName}</span>
                                <span className="truncate text-xs">{user?.emailAddresses[0].emailAddress}</span>
                            </div>
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                        side={isMobile ? "bottom" : "right"}
                        align="end"
                        sideOffset={4}
                    >
                        <DropdownMenuLabel className="p-0 font-normal">
                            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                                <Avatar className="h-8 w-8 rounded-lg">
                                    <AvatarImage src={user?.imageUrl} alt={user?.firstName ?? "Account"} />
                                    <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
                                </Avatar>
                                <div className="grid flex-1 text-left text-sm leading-tight">
                                    <span className="truncate font-semibold">{user?.firstName}</span>
                                    <span className="truncate text-xs">{user?.emailAddresses[0].emailAddress}</span>
                                </div>
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuSub>
                            <DropdownMenuSubTrigger className="gap-2">
                                <UserCog className="h-4 w-4" />
                                Manage account
                            </DropdownMenuSubTrigger>
                            <DropdownMenuSubContent className="min-w-52 rounded-lg">
                                <DropdownMenuItem onClick={() => openUserProfile()}>
                                    <Settings />
                                    Account settings
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => router.push("/profile")}>
                                    <CreditCard />
                                    Profile & Payouts
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                    <Bell />
                                    Notifications
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => router.push("/profile")}>
                                    {verified ? (<>
                                        <Check />
                                        Verified
                                    </>) : (<>
                                        <IconExclamationCircle />
                                        Verification pending
                                    </>)}
                                </DropdownMenuItem>
                            </DropdownMenuSubContent>
                        </DropdownMenuSub>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            disabled={signingOut}
                            onClick={async () => {
                                setSigningOut(true)
                                try {
                                    await signOut({ redirectUrl: "/" })
                                } catch {
                                    setSigningOut(false)
                                }
                            }}
                        >
                            <LogOut />
                            {signingOut ? "Signing out..." : "Sign out"}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    )
}
