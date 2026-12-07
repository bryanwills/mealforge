import { NextResponse } from "next/server"
import { auth } from "@/lib/auth-config"
import { PrismaClient } from "@prisma/client"
import { DataPersistenceService } from "@/lib/data-persistence"

const prisma = new PrismaClient()
const dataService = new DataPersistenceService()

export async function GET() {
  try {
    // Check auth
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

    // Test 1: Get user by auth ID
    const userRecord = await dataService.getUserByClerkId(user.id)

    // Test 2: Sync user
    const synced = await dataService.syncUserFromAuth(
      user.id,
      user.email || "",
      user.name || undefined,
      undefined,
      "nextauth"
    )

    // Test 3: Get user meal plans
    const mealPlans = await (prisma as any).mealPlan.findMany({
      where: { userId: user.id },
      take: 5
    })

    // Test 4: Get user recipes
    const recipes = await (prisma as any).recipe.findMany({
      where: { userId: user.id },
      take: 5
    })

    return NextResponse.json({
      success: true,
      message: "Database connectivity OK",
      details: {
        user: {
          authId: user.id,
          email: user.email,
          name: user.name,
          foundInDb: !!userRecord
        },
        syncedUser: synced
          ? {
              id: (synced as any).id,
              email: (synced as any).email || ""
            }
          : null,
        mealPlanCount: mealPlans.length,
        recentMealPlans: mealPlans.map((p: any) => ({
          id: p.id,
          name: p.name
        })),
        recipeCount: recipes.length,
        recentRecipes: recipes.map((r: any) => ({
          id: r.id,
          title: r.title
        }))
      }
    })
  } catch (error) {
    console.error("Database test failed:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}
