import { NextResponse } from "next/server"
import { auth } from "@/lib/auth-config"
import { DataPersistenceService } from "@/lib/data-persistence"

const dataService = new DataPersistenceService()

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      )
    }
    const user = session.user

    if (!user.id) {
      return NextResponse.json(
        { error: "No user ID in session" },
        { status: 401 }
      )
    }

    // Step 1: Try to find existing user by email
    const existingUser = user.email
      ? await dataService.getUserByEmail(user.email)
      : null

    if (existingUser) {
      console.log("[user-sync:test] Found existing user in database", {
        userId: existingUser.id,
        email: existingUser.email
      })
    }

    // Step 2: Sync user from auth provider
    const syncedUser = await dataService.syncUserFromAuth(
      user.id,
      user.email || "",
      user.name || undefined,
      undefined,
      "nextauth"
    )

    console.log("[user-sync:test] User sync completed", {
      userId: (syncedUser as any).id,
      email: (syncedUser as any).email,
      name: (syncedUser as any).name
    })

    // Step 3: Verify user record
    const verifiedUser = await dataService.getUserByEmail(
      user.email || "unknown-user"
    )

    return NextResponse.json({
      success: true,
      message: "User sync test completed",
      details: {
        authUser: {
          id: user.id,
          email: user.email,
          name: user.name
        },
        databaseUser: existingUser
          ? {
              id: existingUser.id,
              email: existingUser.email,
              name: (existingUser as any).name,
              firstName: (existingUser as any).firstName,
              lastName: (existingUser as any).lastName,
              createdAt: existingUser.createdAt
            }
          : null,
        syncedUser: {
          id: (syncedUser as any).id,
          email: (syncedUser as any).email,
          name: (syncedUser as any).name,
          updatedAt: (syncedUser as any).updatedAt
        },
        verification: {
          userFoundInDb: !!verifiedUser,
          emailMatches: verifiedUser?.email === user.email
        }
      }
    })
  } catch (error) {
    console.error("[user-sync:test] User sync test failed:", error)
    return NextResponse.json(
      {
        error: "User sync test failed",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}
