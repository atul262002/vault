import NavDash from '@/components/dashboardComponents/nav-dash'
import Sidebar from '@/components/globalComponents/sidebar'
import React, { Suspense } from 'react'
import { Navbar } from '@/components/globalComponents/navbar';
import { currentUser } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { redirect, unstable_rethrow } from 'next/navigation';

// True when the signed-in user still has to add their WhatsApp number. A
// brand-new user has no row yet (it's created on first API call), so that
// counts too. If Clerk or the database can't be reached, skip the check
// instead of crashing the whole dashboard: it's only a redirect, and every
// page and API route still enforces sign-in on its own.
async function needsOnboarding() {
  try {
    const clerkUser = await currentUser();
    const email = clerkUser?.emailAddresses[0]?.emailAddress;
    if (!email) return false;
    const dbUser = await prisma.user.findUnique({
      where: { email },
      select: { whatsappNumber: true },
    });
    return !dbUser?.whatsappNumber;
  } catch (error) {
    // Let Next's own control-flow errors (dynamic rendering, redirects)
    // through; only real Clerk/database failures are swallowed.
    unstable_rethrow(error);
    console.error("Onboarding check failed; rendering dashboard without it:", error);
    return false;
  }
}

const DashboardLayout = async ({
  children,
}: {
  children: React.ReactNode;
}) => {
  if (await needsOnboarding()) {
    redirect('/onboarding');
  }

  return (
    <div>
      <Navbar />
      <Suspense>
        <NavDash />
      </Suspense>
      <Sidebar>
        <Suspense>
          {children}
        </Suspense>
      </Sidebar>
    </div>
  )
}

export default DashboardLayout
