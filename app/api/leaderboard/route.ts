import { NextResponse } from 'next/server'
import { getAllUsers } from '@/lib/db'

export async function GET() {
  try {
    const users = await getAllUsers()
    // Citizen-only leaderboard: officials (role === 'official') are never ranked here.
    // New officers start at 5000 points and would otherwise always top citizen rankings.
    const citizens = users.filter((u) => u.role === 'citizen')
    // Sort users by points descending
    const sorted = [...citizens].sort((a, b) => (b.points || 0) - (a.points || 0))
    return NextResponse.json({ success: true, users: sorted })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch leaderboard' },
      { status: 500 },
    )
  }
}
